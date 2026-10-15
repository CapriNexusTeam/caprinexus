import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ModuleContainer } from '../../ModuleContainer';
import { ModuleBanner } from '../../ModuleBanner';
import { 
  GuiaRebeneficio, 
  GuiaStatus, 
  ProducaoApontamento, 
  FilaLog, 
  FilaLogAcao, 
  ReorderDetalhe,
  FilaSugestao,
  FilaNotificacaoItem,
  FilaNotificacaoTipo,
  FilaSubTab
} from '../types';
import { normalizarNomeCliente, getHojeStr } from '../calculations';
import { FilaMaquinacaoTab } from '../tabs/FilaMaquinacaoTab';
import { FilaNotificacoesPopover } from '../components/FilaNotificacoesPopover';
import { ApresentacaoFilaModal } from '../components/ApresentacaoFilaModal';
import { useFirestoreCollection } from '../../../hooks/useFirestoreCollection';
import { useNotify } from '../../../context/NotificationContext';
import { useAuth } from '../../../context/AuthContext';
import { Truck, PackageCheck, ArrowLeft, Tv } from 'lucide-react';

export interface FilaOperacaoGenericModuleViewProps {
  operacaoTipo: 'RECEBIMENTO' | 'EXPEDICAO';
  onVoltar: () => void;
}

export const FilaOperacaoGenericModuleView: React.FC<FilaOperacaoGenericModuleViewProps> = ({
  operacaoTipo,
  onVoltar
}) => {
  const { notify } = useNotify();
  const { user } = useAuth();
  const isReorderingRef = useRef(false);

  const isRecebimento = operacaoTipo === 'RECEBIMENTO';

  // Chaves de armazenamento isoladas
  const STORAGE_KEY_GUIAS = isRecebimento ? 'capri_recebimento_guias_v1' : 'capri_expedicao_guias_v1';
  const STORAGE_KEY_APONTAMENTOS = isRecebimento ? 'capri_recebimento_apontamentos_v1' : 'capri_expedicao_apontamentos_v1';
  const STORAGE_KEY_LOGS = isRecebimento ? 'capri_recebimento_logs_v1' : 'capri_expedicao_logs_v1';
  const STORAGE_KEY_SUGESTOES = isRecebimento ? 'capri_recebimento_sugestoes_v1' : 'capri_expedicao_sugestoes_v1';
  const STORAGE_KEY_NOTIFICACOES = isRecebimento ? 'capri_recebimento_notificacoes_v1' : 'capri_expedicao_notificacoes_v1';
  const STORAGE_KEY_SUBTAB = isRecebimento ? 'talos_fila_recebimento_subtab' : 'talos_fila_expedicao_subtab';

  // Nomes de Colecoes do Firestore estritamente isoladas
  const COLLECTION_GUIAS = isRecebimento ? 'recebimento_guias' : 'expedicao_guias';
  const COLLECTION_PRODUCAO = isRecebimento ? 'recebimento_producao' : 'expedicao_producao';
  const COLLECTION_LOGS = isRecebimento ? 'recebimento_logs' : 'expedicao_logs';
  const COLLECTION_SUGESTOES = isRecebimento ? 'recebimento_sugestoes' : 'expedicao_sugestoes';
  const COLLECTION_NOTIFICACOES = isRecebimento ? 'recebimento_notificacoes' : 'expedicao_notificacoes';

  const currentUserName = useMemo(() => {
    return user?.username || user?.email?.split('@')[0] || 'Operador';
  }, [user]);

  // 1. Conexao Firestore: Guias
  const {
    data: firestoreGuias,
    addDoc: firestoreAddDoc,
    updateDoc: firestoreUpdateDoc,
    deleteDoc: firestoreDeleteDoc,
    batchAdd: firestoreBatchAdd,
  } = useFirestoreCollection<GuiaRebeneficio>(COLLECTION_GUIAS, {
    orderByField: 'ordem',
    orderDirection: 'asc'
  });

  // 2. Conexao Firestore: Apontamentos de Producao
  const {
    data: firestoreApontamentos,
    addDoc: firestoreAddApontamento,
    updateDoc: firestoreUpdateApontamento,
    deleteDoc: firestoreDeleteApontamento
  } = useFirestoreCollection<ProducaoApontamento>(COLLECTION_PRODUCAO, {
    orderByField: 'data',
    orderDirection: 'desc'
  });

  // 3. Conexao Firestore: Logs de Auditoria
  const {
    data: firestoreLogs,
    addDoc: firestoreAddLog
  } = useFirestoreCollection<FilaLog>(COLLECTION_LOGS, {
    orderByField: 'dataHora',
    orderDirection: 'desc'
  });

  // 4. Conexao Firestore: Sugestoes
  const {
    data: firestoreSugestoes,
    addDoc: firestoreAddSugestao,
    updateDoc: firestoreUpdateSugestao,
    deleteDoc: firestoreDeleteSugestao
  } = useFirestoreCollection<FilaSugestao>(COLLECTION_SUGESTOES, {
    orderByField: 'dataHoraIso',
    orderDirection: 'desc'
  });

  // 5. Conexao Firestore: Notificacoes
  const {
    data: firestoreNotificacoes,
    addDoc: firestoreAddNotificacao,
    deleteDoc: firestoreDeleteNotificacao
  } = useFirestoreCollection<FilaNotificacaoItem>(COLLECTION_NOTIFICACOES, {
    orderByField: 'timestamp',
    orderDirection: 'desc'
  });

  // Bases Locais (sem dados ficticios inventados)
  const [localGuias, setLocalGuias] = useState<GuiaRebeneficio[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_GUIAS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [localApontamentos, setLocalApontamentos] = useState<ProducaoApontamento[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_APONTAMENTOS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [localLogs, setLocalLogs] = useState<FilaLog[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_LOGS);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [localSugestoes, setLocalSugestoes] = useState<FilaSugestao[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SUGESTOES);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [localNotificacoes, setLocalNotificacoes] = useState<FilaNotificacaoItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_NOTIFICACOES);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Sub-aba ativa
  const [currentSubTab, setCurrentSubTab] = useState<FilaSubTab>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SUBTAB);
      if (saved && ['pcp_dashboard', 'sequencia_fila', 'produtividade', 'sugestoes', 'logs'].includes(saved)) {
        return saved as FilaSubTab;
      }
    } catch {}
    return 'pcp_dashboard';
  });

  // Estado para Modal de Apresentacao TV independente
  const [isApresentacaoOpen, setIsApresentacaoOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SUBTAB, currentSubTab);
    } catch {}
  }, [currentSubTab, STORAGE_KEY_SUBTAB]);

  // Sincronizacao do Firestore para Local
  useEffect(() => {
    if (isReorderingRef.current) return;
    if (firestoreGuias && firestoreGuias.length > 0) {
      setLocalGuias(firestoreGuias);
      try {
        localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(firestoreGuias));
      } catch (_) {}
    }
  }, [firestoreGuias, STORAGE_KEY_GUIAS]);

  useEffect(() => {
    if (firestoreApontamentos && firestoreApontamentos.length > 0) {
      setLocalApontamentos(firestoreApontamentos);
      try {
        localStorage.setItem(STORAGE_KEY_APONTAMENTOS, JSON.stringify(firestoreApontamentos));
      } catch (_) {}
    }
  }, [firestoreApontamentos, STORAGE_KEY_APONTAMENTOS]);

  useEffect(() => {
    if (firestoreLogs && firestoreLogs.length > 0) {
      setLocalLogs(firestoreLogs);
      try {
        localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(firestoreLogs));
      } catch (_) {}
    }
  }, [firestoreLogs, STORAGE_KEY_LOGS]);

  useEffect(() => {
    if (firestoreSugestoes && firestoreSugestoes.length > 0) {
      setLocalSugestoes(firestoreSugestoes);
      try {
        localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(firestoreSugestoes));
      } catch (_) {}
    }
  }, [firestoreSugestoes, STORAGE_KEY_SUGESTOES]);

  useEffect(() => {
    if (firestoreNotificacoes && firestoreNotificacoes.length > 0) {
      setLocalNotificacoes(firestoreNotificacoes);
      try {
        localStorage.setItem(STORAGE_KEY_NOTIFICACOES, JSON.stringify(firestoreNotificacoes));
      } catch (_) {}
    }
  }, [firestoreNotificacoes, STORAGE_KEY_NOTIFICACOES]);

  // Dados consolidados
  const guias = useMemo(() => {
    if (firestoreGuias && firestoreGuias.length > 0) return firestoreGuias;
    return localGuias;
  }, [firestoreGuias, localGuias]);

  const apontamentos = useMemo(() => {
    if (firestoreApontamentos && firestoreApontamentos.length > 0) return firestoreApontamentos;
    return localApontamentos;
  }, [firestoreApontamentos, localApontamentos]);

  const logs = useMemo(() => {
    if (firestoreLogs && firestoreLogs.length > 0) return firestoreLogs;
    return localLogs;
  }, [firestoreLogs, localLogs]);

  // Handlers de Logs e Notificacoes
  const registrarLog = (acao: FilaLogAcao, titulo: string, detalhes?: string) => {
    const novoLog: FilaLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      dataHora: new Date().toISOString(),
      usuario: currentUserName,
      acao,
      titulo,
      detalhes
    };
    setLocalLogs(prev => {
      const atualizados = [novoLog, ...prev].slice(0, 500);
      try { localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(atualizados)); } catch (_) {}
      return atualizados;
    });
    firestoreAddLog(novoLog).catch(() => {});
  };

  const criarNotificacao = (tipo: FilaNotificacaoTipo, titulo: string, detalhes: string) => {
    const now = new Date();
    const dia = String(now.getDate()).padStart(2, '0');
    const mes = String(now.getMonth() + 1).padStart(2, '0');
    const ano = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');

    const item: FilaNotificacaoItem = {
      id: `notif-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      tipo,
      titulo,
      detalhes,
      dataHora: `${dia}/${mes}/${ano} — ${hh}:${mm}`,
      timestamp: Date.now(),
      lida: false
    };
    setLocalNotificacoes(prev => {
      const atualizadas = [item, ...prev].slice(0, 100);
      try { localStorage.setItem(STORAGE_KEY_NOTIFICACOES, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });
    firestoreAddNotificacao(item).catch(() => {});
  };

  const handleDeleteNotificacao = async (id: string) => {
    setLocalNotificacoes(prev => {
      const filtradas = prev.filter(n => n.id !== id);
      try { localStorage.setItem(STORAGE_KEY_NOTIFICACOES, JSON.stringify(filtradas)); } catch (_) {}
      return filtradas;
    });
    try { await firestoreDeleteNotificacao(id); } catch (_) {}
  };

  const handleClearNotificacoes = async () => {
    setLocalNotificacoes([]);
    try { localStorage.removeItem(STORAGE_KEY_NOTIFICACOES); } catch (_) {}
  };

  const handleClearLogs = async () => {
    setLocalLogs([]);
    try { localStorage.removeItem(STORAGE_KEY_LOGS); } catch (_) {}
  };

  // Handlers de Guias
  const handleAddGuia = async (guiaData: Omit<GuiaRebeneficio, 'id'>) => {
    const id = `guia-${operacaoTipo.toLowerCase()}-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
    const depPadrao = normalizarNomeCliente(guiaData.depositante);
    const novaGuia: GuiaRebeneficio = {
      ...guiaData,
      depositante: depPadrao,
      id,
      criadoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString()
    };

    setLocalGuias(prev => {
      const atualizadas = [...prev, novaGuia];
      try { localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });

    try {
      await firestoreAddDoc(novaGuia);
    } catch (_) {}

    registrarLog('CRIACAO', `Guia [${novaGuia.numeroGuia}] cadastrada na ${isRecebimento ? 'Fila de Recebimento' : 'Fila de Expedição'}`);
    criarNotificacao('FILA', 'Nova Guia Cadastrada', `Guia [${novaGuia.numeroGuia}] inserida na programação.`);

    notify.success({
      title: 'Guia Cadastrada',
      message: `A guia [${novaGuia.numeroGuia}] foi inserida com sucesso.`
    });
  };

  const handleBatchAddGuias = async (guiasData: Omit<GuiaRebeneficio, 'id'>[]) => {
    if (guiasData.length === 0) return;
    const novasGuias: GuiaRebeneficio[] = guiasData.map((g, idx) => ({
      ...g,
      depositante: normalizarNomeCliente(g.depositante),
      id: `guia-${operacaoTipo.toLowerCase()}-${Date.now()}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
      criadoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString()
    }));

    setLocalGuias(prev => {
      const atualizadas = [...prev, ...novasGuias];
      try { localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });

    try {
      await firestoreBatchAdd(novasGuias);
    } catch (_) {}

    registrarLog('IMPORTACAO', `Importação de ${novasGuias.length} guias na fila.`);
    notify.success({
      title: 'Guias Importadas',
      message: `${novasGuias.length} guias foram adicionadas com sucesso.`
    });
  };

  const handleUpdateGuia = async (guiaAtualizada: GuiaRebeneficio) => {
    const depPadrao = normalizarNomeCliente(guiaAtualizada.depositante);
    const atualizada: GuiaRebeneficio = {
      ...guiaAtualizada,
      depositante: depPadrao,
      atualizadoEm: new Date().toISOString()
    };

    setLocalGuias(prev => {
      const atualizadas = prev.map(g => g.id === atualizada.id ? atualizada : g);
      try { localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });

    try {
      await firestoreUpdateDoc(atualizada.id, atualizada);
    } catch (_) {}

    registrarLog('EDICAO', `Guia [${atualizada.numeroGuia}] atualizada`);
  };

  const handleDeleteGuia = async (id: string) => {
    const guiaAlvo = guias.find(g => g.id === id);
    setLocalGuias(prev => {
      const atualizadas = prev.filter(g => g.id !== id);
      try { localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });

    try {
      await firestoreDeleteDoc(id);
    } catch (_) {}

    registrarLog('EXCLUSAO', `Guia [${guiaAlvo?.numeroGuia || id}] removida da fila`);
    notify.info({
      title: 'Guia Removida',
      message: 'A guia foi excluída da programação.'
    });
  };

  const handleStatusChange = async (id: string, newStatus: GuiaStatus) => {
    const guiaAlvo = guias.find(g => g.id === id);
    if (!guiaAlvo) return;

    let updatedDataInicio = guiaAlvo.dataInicioProcessamento;
    let updatedDataTermino = guiaAlvo.dataTermino;
    let updatedConcluidaEm = guiaAlvo.concluidaEm;

    if (newStatus === 'Em execução') {
      if (!updatedDataInicio) {
        updatedDataInicio = getHojeStr();
      }
    } else if (newStatus === 'Concluído') {
      if (!updatedDataTermino) {
        updatedDataTermino = getHojeStr();
      }
      if (!updatedConcluidaEm) {
        updatedConcluidaEm = new Date().toISOString();
      }
    }

    const updates: Partial<GuiaRebeneficio> = {
      status: newStatus,
      dataInicioProcessamento: updatedDataInicio,
      dataTermino: updatedDataTermino,
      concluidaEm: updatedConcluidaEm,
      atualizadoEm: new Date().toISOString()
    };

    setLocalGuias(prev => {
      const atualizadas = prev.map(g => g.id === id ? { ...g, ...updates } : g);
      try { localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });

    try {
      await firestoreUpdateDoc(id, updates);
    } catch (_) {}

    registrarLog('STATUS', `Guia [${guiaAlvo.numeroGuia}] alterada para ${newStatus}`);
  };

  const handleReorderGuias = async (guiasReordenadas: GuiaRebeneficio[], detalheMovimento?: ReorderDetalhe) => {
    isReorderingRef.current = true;
    setLocalGuias(guiasReordenadas);
    try {
      localStorage.setItem(STORAGE_KEY_GUIAS, JSON.stringify(guiasReordenadas));
    } catch (_) {}

    try {
      await Promise.all(
        guiasReordenadas.map(g => firestoreUpdateDoc(g.id, { ordem: g.ordem, atualizadoEm: new Date().toISOString() }))
      );
    } catch (_) {} finally {
      setTimeout(() => { isReorderingRef.current = false; }, 400);
    }

    if (detalheMovimento) {
      registrarLog('ORDEM', `Guia [${detalheMovimento.guiaNumero}] movida da posição #${detalheMovimento.fromPos} para #${detalheMovimento.toPos}`);
    }
  };

  // Handlers de Produtividade / Apontamento
  const handleAddApontamento = async (apontamentoData: Omit<ProducaoApontamento, 'id'>) => {
    const id = `apontamento-${operacaoTipo.toLowerCase()}-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
    const novoApontamento: ProducaoApontamento = {
      ...apontamentoData,
      id,
      criadoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString()
    };

    setLocalApontamentos(prev => {
      const atualizados = [novoApontamento, ...prev];
      try { localStorage.setItem(STORAGE_KEY_APONTAMENTOS, JSON.stringify(atualizados)); } catch (_) {}
      return atualizados;
    });

    try {
      await firestoreAddApontamento(novoApontamento);
    } catch (_) {}

    registrarLog('PRODUCAO', `Apontamento de ${novoApontamento.sacasProduzidas} sacas no dia ${novoApontamento.data}`);
    notify.success({
      title: 'Produtividade Registrada',
      message: `${novoApontamento.sacasProduzidas} sacas apontadas no dia ${novoApontamento.data}.`
    });
  };

  const handleUpdateApontamento = async (updated: ProducaoApontamento) => {
    setLocalApontamentos(prev => {
      const atualizados = prev.map(a => a.id === updated.id ? updated : a);
      try { localStorage.setItem(STORAGE_KEY_APONTAMENTOS, JSON.stringify(atualizados)); } catch (_) {}
      return atualizados;
    });

    try {
      await firestoreUpdateApontamento(updated.id, updated);
    } catch (_) {}

    registrarLog('PRODUCAO', `Apontamento do dia ${updated.data} atualizado para ${updated.sacasProduzidas} sacas`);
  };

  const handleDeleteApontamento = async (id: string) => {
    const itemAlvo = apontamentos.find(a => a.id === id);
    setLocalApontamentos(prev => {
      const atualizados = prev.filter(a => a.id !== id);
      try { localStorage.setItem(STORAGE_KEY_APONTAMENTOS, JSON.stringify(atualizados)); } catch (_) {}
      return atualizados;
    });

    try {
      await firestoreDeleteApontamento(id);
    } catch (_) {}

    registrarLog('EXCLUSAO', `Apontamento de ${itemAlvo?.sacasProduzidas || 0} sacas removido`);
  };

  // Handlers de Sugestoes
  const handleAddSugestao = async (sugestaoData: Omit<FilaSugestao, 'id'> & { id?: string }) => {
    const id = sugestaoData.id || `sug-${operacaoTipo.toLowerCase()}-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
    const now = new Date();
    const dia = String(now.getDate()).padStart(2, '0');
    const mes = String(now.getMonth() + 1).padStart(2, '0');
    const ano = now.getFullYear();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');

    const novaSugestao: FilaSugestao = {
      ...sugestaoData,
      id,
      data: `${dia}/${mes}/${ano}`,
      hora: `${hh}:${mm}`,
      dataHoraIso: now.toISOString(),
      criadoPor: currentUserName
    };

    setLocalSugestoes(prev => {
      const atualizadas = [novaSugestao, ...prev];
      try { localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });

    try { await firestoreAddSugestao(novaSugestao); } catch (_) {}
    registrarLog('SUGESTAO', `Sugestão "${novaSugestao.sugestao.slice(0, 30)}..." enviada.`);
  };

  const handleUpdateSugestao = async (id: string, updates: Partial<FilaSugestao>) => {
    setLocalSugestoes(prev => {
      const atualizadas = prev.map(s => s.id === id ? { ...s, ...updates } : s);
      try { localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });
    try { await firestoreUpdateSugestao(id, updates); } catch (_) {}
  };

  const handleDeleteSugestao = async (id: string) => {
    setLocalSugestoes(prev => {
      const atualizadas = prev.filter(s => s.id !== id);
      try { localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });
    try { await firestoreDeleteSugestao(id); } catch (_) {}
  };

  const handleBatchDeleteSugestoes = async (ids: string[]) => {
    setLocalSugestoes(prev => {
      const atualizadas = prev.filter(s => !ids.includes(s.id));
      try { localStorage.setItem(STORAGE_KEY_SUGESTOES, JSON.stringify(atualizadas)); } catch (_) {}
      return atualizadas;
    });
    try {
      await Promise.all(ids.map(id => firestoreDeleteSugestao(id)));
    } catch (_) {}
  };

  const tituloOperacao = isRecebimento ? 'FILA DE RECEBIMENTO' : 'FILA DE EXPEDIÇÃO';
  const subtituloOperacao = isRecebimento 
    ? 'Sequenciamento de descarga, agendamento de lotes de entrada e simulação de capacidade para o próximo dia operacional.'
    : 'Programação de saída e carregamento, controle de caminhões para embarque e expedição de sacas.';
  const themeColor = isRecebimento ? 'cyan' : 'emerald';
  const tvLabel = isRecebimento ? 'Modo Apresentação Recebimento' : 'Modo Apresentação Expedição';
  const modalTvLabel = isRecebimento ? 'MODO APRESENTAÇÃO RECEBIMENTO' : 'MODO APRESENTAÇÃO EXPEDIÇÃO';
  const tituloPainel = isRecebimento ? 'PAINEL OPERACIONAL DE RECEBIMENTO' : 'PAINEL OPERACIONAL DE EXPEDIÇÃO';

  return (
    <div className="relative min-h-screen">
      {/* Background Tematico Homologado TALOS (35% Opacidade) */}
      <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        <img 
          src="/roasted_coffee_beans.jpg?v=1" 
          alt={tituloOperacao} 
          className="w-full h-full object-cover object-center transform scale-105 opacity-[0.35]"
        />
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-slate-950/65"></div>
        <div className={`absolute inset-0 bg-radial ${isRecebimento ? 'from-cyan-500/5' : 'from-emerald-500/5'} via-transparent to-slate-950/70`}></div>
      </div>

      <ModuleContainer className="relative z-10 p-3 sm:p-5 lg:p-7 space-y-6 max-w-[1600px] mx-auto min-h-screen text-slate-800 dark:text-slate-200">
        {/* Banner Oficial do Modulo com Botao Voltar as Operacoes */}
        <ModuleBanner
          title={tituloOperacao}
          subtitle={subtituloOperacao}
          icon={isRecebimento ? <Truck size={24} className="text-white" /> : <PackageCheck size={24} className="text-white" />}
          themeColor={themeColor}
          backgroundImage="/roasted_coffee_beans.jpg?v=1"
          actions={
            <div className="flex items-center gap-2 sm:gap-3 flex-wrap justify-end">
              {/* Botao de Retorno as Operacoes */}
              <button
                type="button"
                onClick={onVoltar}
                className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs backdrop-blur-md border border-white/20 transition-all cursor-pointer shadow-xs active:scale-95"
                title="Voltar para a tela de seleção das 3 Operações"
              >
                <ArrowLeft size={14} />
                <span>Voltar às Operações</span>
              </button>

              {/* Botao Direto Modo Apresentacao TV */}
              <button
                type="button"
                onClick={() => setIsApresentacaoOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/80 hover:bg-slate-900 text-white font-bold text-xs border border-white/10 transition-all cursor-pointer shadow-xs active:scale-95"
                title={`Abrir Modo Apresentação em Tela Cheia (${tvLabel})`}
              >
                <Tv size={14} className={isRecebimento ? 'text-cyan-400' : 'text-emerald-400'} />
                <span>{tvLabel}</span>
              </button>

              {/* Popover de Notificacoes */}
              <FilaNotificacoesPopover
                notificacoesDb={localNotificacoes}
                sugestoes={localSugestoes}
                guias={guias}
                logs={logs}
                onDeleteNotificacao={handleDeleteNotificacao}
                onClearNotificacoes={handleClearNotificacoes}
                onNavigateToTab={(tab) => setCurrentSubTab(tab)}
              />
            </div>
          }
        />

        {/* Visualizacao das Abas Operacionais */}
        <div className="w-full">
          <FilaMaquinacaoTab
            guias={guias}
            apontamentos={apontamentos}
            logs={logs}
            sugestoes={localSugestoes}
            operacaoNome={isRecebimento ? 'Recebimento' : 'Expedição'}
            themeColor={themeColor}
            onAddGuia={handleAddGuia}
            onBatchAddGuias={handleBatchAddGuias}
            onUpdateGuia={handleUpdateGuia}
            onDeleteGuia={handleDeleteGuia}
            onStatusChange={handleStatusChange}
            onReorderGuias={handleReorderGuias}
            onAddApontamento={handleAddApontamento}
            onUpdateApontamento={handleUpdateApontamento}
            onDeleteApontamento={handleDeleteApontamento}
            onAddSugestao={handleAddSugestao}
            onUpdateSugestao={handleUpdateSugestao}
            onDeleteSugestao={handleDeleteSugestao}
            onBatchDeleteSugestoes={handleBatchDeleteSugestoes}
            onRegistrarLog={registrarLog}
            onClearLogs={handleClearLogs}
            currentUser={currentUserName}
            activeSubTab={currentSubTab}
            onSubTabChange={setCurrentSubTab}
          />
        </div>
      </ModuleContainer>

      {/* Modal Apresentacao TV independente para a Operacao */}
      <ApresentacaoFilaModal
        isOpen={isApresentacaoOpen}
        onClose={() => setIsApresentacaoOpen(false)}
        guias={guias}
        apontamentos={apontamentos}
        tituloPainel={tituloPainel}
        tvLabel={modalTvLabel}
        themeColor={themeColor}
      />
    </div>
  );
};
