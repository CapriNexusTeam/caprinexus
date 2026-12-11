import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import {
  Truck,
  ClipboardCheck,
  FileText,
  BookOpen,
  ArrowRightLeft,
  Lightbulb,
  Lock,
  X
} from 'lucide-react';
import { ModuleContainer } from '../ModuleContainer';
import { ModuleBanner } from '../ModuleBanner';
import { ModuleTabs } from '../ModuleTabs';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useAuth } from '../../context/AuthContext';
import { hasPermission, isAdminOrMaster } from '../../rbac';
import {
  fetchPatioChecklistsFromTurso,
  savePatioChecklistToTurso,
  savePatioVeiculoToTurso
} from '../../services/tursoService';
import { ModuloSugestoesTab } from '../common/moduleExtras/ModuloSugestoesTab';
import { ModuloLogsTab } from '../common/moduleExtras/ModuloLogsTab';
import { ModuloSugestao, ModuloLog, ModuloLogAcao } from '../common/moduleExtras/types';
import {
  VeiculoPatio,
  RegistroChecklistAcesso,
  DocumentacaoEmbarque,
  CadastroMotoristaHistorico,
  PerfilAcessoChecklist,
  StatusEtapaPatio,
  isOperacaoContainer
} from './types';
import {
  STORAGE_PATIO_KEYS,
  INITIAL_VEICULOS_PATIO_MOCK,
  INITIAL_MOTORISTAS_MOCK,
  INITIAL_DOCS_EMBARQUE_MOCK
} from './constants';
import { PatioGestaoTab } from './tabs/PatioGestaoTab';
import { ChecklistsAcessoTab } from './tabs/ChecklistsAcessoTab';
import { DocumentacaoEmbarqueTab } from './tabs/DocumentacaoEmbarqueTab';
import { RegrasFluxoTab } from './tabs/RegrasFluxoTab';
import {
  subscribePatioDocumentos,
  subscribePatioVeiculos,
  subscribePatioChecklists,
  subscribePatioMotoristas,
  salvarDocumentoFirestore,
  excluirDocumentoFirestore,
  salvarVeiculoFirestore,
  excluirVeiculoFirestore,
  salvarChecklistFirestore,
  salvarMotoristaFirestore,
  sincronizarPendenciasLocaisParaNuvem,
  sanearDatasDocumentoEmbarque,
  ordenarDocumentosCronologicamente
} from './patioLogisticaService';
import {
  notificarNovaEntradaPatio,
  notificarConclusaoChecklist
} from './patioNotificationService';

const PATIO_ONDE_SE_APLICA_PRESETS = [
  'Fila de Pátio e Chegada',
  'Portaria e Cadastro de Motoristas',
  'Checklists de Entrada / Saída',
  'Documentação e Fotos de Embarque',
  'Regras de Fluxo e Movimentação',
  'Geral do Pátio e Logística'
];

interface PatioLogisticaModuleViewProps {
  embedMode?: boolean;
}

export const PatioLogisticaModuleView: React.FC<PatioLogisticaModuleViewProps> = ({ embedMode }) => {
  const { user } = useAuth();
  const userRole = user?.role;
  const isAdmin = isAdminOrMaster(user);
  const isPortariaRole = !isAdmin && (userRole === 'portaria' || Boolean(user?.username?.toLowerCase().includes('portaria')) || Boolean(user?.email?.toLowerCase().includes('portaria')));
  const isBalancaRole = !isAdmin && userRole === 'balanca';
  const isArmazemRole = !isAdmin && userRole === 'armazem';
  const isLogisticaRole = !isAdmin && userRole === 'logistica';
  const isQualidadeRole = !isAdmin && userRole === 'qualidade';

  const hasMacro = isAdmin || isLogisticaRole;

  // Permissões granulares de abas
  const canPatio = !isPortariaRole && (isAdmin || isLogisticaRole || hasPermission(user, 'patio_gestao') || hasPermission(user, 'patio_logistica'));
  const userAllowedModules = Array.isArray((user as any)?.allowedModules)
    ? ((user as any).allowedModules as string[])
    : [];
  const userSpecialCapabilities = Array.isArray((user as any)?.specialCapabilities)
    ? ((user as any).specialCapabilities as string[])
    : [];
  const canDoc =
    isAdmin ||
    hasPermission(user, 'patio_documentacao') ||
    userAllowedModules.includes('patio_documentacao') ||
    userAllowedModules.includes('documentacao_embarque') ||
    userSpecialCapabilities.includes('patio_documentacao') ||
    userSpecialCapabilities.includes('documentacao_embarque');

  const roleChecklistMap: Partial<Record<string, PerfilAcessoChecklist>> = {
    portaria: 'portaria',
    balanca: 'balanca',
    armazem: 'armazem',
    qualidade: 'qualidade',
    logistica: 'logistica'
  };

  // Checklists com permissão concedida
  const allowedChecklists = useMemo<PerfilAcessoChecklist[]>(() => {
    // 1. Administradores têm acesso pleno e irrestrito a todos os checklists
    if (isAdmin) {
      return ['portaria', 'balanca', 'armazem', 'qualidade', 'logistica'];
    }

    // 2. Respeita estritamente permissões customizadas concedidas individualmente pelo Admin
    if (user?.useCustomPermissions) {
      const list: PerfilAcessoChecklist[] = [];
      const perms = user.permissions || {};
      const allowed = Array.isArray((user as any).allowedModules) ? (user as any).allowedModules : [];

      if ((perms['patio_checklist_portaria'] && perms['patio_checklist_portaria'].length > 0) || allowed.includes('patio_checklist_portaria')) list.push('portaria');
      if ((perms['patio_checklist_balanca'] && perms['patio_checklist_balanca'].length > 0) || allowed.includes('patio_checklist_balanca')) list.push('balanca');
      if ((perms['patio_checklist_armazem'] && perms['patio_checklist_armazem'].length > 0) || allowed.includes('patio_checklist_armazem')) list.push('armazem');
      if ((perms['patio_checklist_qualidade'] && perms['patio_checklist_qualidade'].length > 0) || allowed.includes('patio_checklist_qualidade')) list.push('qualidade');
      if ((perms['patio_checklist_logistica'] && perms['patio_checklist_logistica'].length > 0) || allowed.includes('patio_checklist_logistica')) list.push('logistica');

      return list;
    }

    // 3. Regra estrita por papel padrão: cada setor acessa única e exclusivamente seu respectivo checklist
    if (isPortariaRole) {
      return ['portaria'];
    }
    if (isBalancaRole) {
      return ['balanca'];
    }
    if (isArmazemRole) {
      return ['armazem'];
    }
    if (isQualidadeRole) {
      return ['qualidade'];
    }
    if (isLogisticaRole) {
      return ['logistica'];
    }

    // 4. Checagem granular complementar
    const list: PerfilAcessoChecklist[] = [];
    if (hasPermission(user, 'patio_checklist_portaria')) list.push('portaria');
    if (hasPermission(user, 'patio_checklist_balanca')) list.push('balanca');
    if (hasPermission(user, 'patio_checklist_armazem')) list.push('armazem');
    if (hasPermission(user, 'patio_checklist_qualidade')) list.push('qualidade');
    if (hasPermission(user, 'patio_checklist_logistica')) list.push('logistica');

    if (list.length > 0) return list;

    // Fallback seguro baseado no papel do usuário
    if (userRole && roleChecklistMap[userRole]) {
      return [roleChecklistMap[userRole]!];
    }
    return [];
  }, [user, isAdmin, isPortariaRole, isBalancaRole, isArmazemRole, isQualidadeRole, isLogisticaRole, userRole]);

  const canChecklists = isAdmin || allowedChecklists.length > 0;
  const acessoRestrito: PerfilAcessoChecklist | undefined = !isAdmin && allowedChecklists.length === 1 ? allowedChecklists[0] : undefined;

  const currentUserName = user?.username || user?.email?.split('@')[0] || (
    isPortariaRole ? 'Portaria CapriFlow' :
    isBalancaRole ? 'Balança CapriFlow' :
    isArmazemRole ? 'Armazém CapriFlow' :
    isLogisticaRole ? 'Logística CapriFlow' :
    isQualidadeRole ? 'Qualidade CapriFlow' :
    'Operador Pátio'
  );

  const [activeTab, setActiveTab] = useState<'patio' | 'checklists' | 'documentacao' | 'regras' | 'sugestoes' | 'logs'>(() => {
    try {
      const rawHash = window.location.hash || '';
      const queryPart = rawHash.includes('?') ? rawHash.split('?')[1] : window.location.search;
      const searchParamsObj = new URLSearchParams(queryPart);
      const tabParam = searchParamsObj.get('tab');
      if ((tabParam === 'checklists' || tabParam === 'checklist') && canChecklists) return 'checklists';
      if (tabParam === 'documentacao' && canDoc) return 'documentacao';
      if (tabParam === 'regras' && (isAdmin || isLogisticaRole)) return 'regras';
      if (tabParam === 'sugestoes' && (isAdmin || isLogisticaRole)) return 'sugestoes';
      if (tabParam === 'logs' && (isAdmin || isLogisticaRole)) return 'logs';
    } catch (_) {}
    if (isPortariaRole || (!canPatio && canChecklists)) return 'checklists';
    if (canPatio) return 'patio';
    if (canDoc) return 'documentacao';
    return 'checklists';
  });

  // 1. Sincronização em tempo real das Sugestões
  const {
    data: firestoreSugestoes,
    addDoc: addSugestaoFirestore,
    updateDoc: updateSugestaoFirestore,
    deleteDoc: deleteSugestaoFirestore
  } = useFirestoreCollection<ModuloSugestao>('patio_logistica_sugestoes', {
    orderByField: 'dataHoraIso',
    orderDirection: 'desc'
  });

  // 2. Sincronização em tempo real dos Logs de Auditoria
  const {
    data: firestoreLogs,
    addDoc: addLogFirestore,
    deleteDoc: deleteLogFirestore
  } = useFirestoreCollection<ModuloLog>('patio_logistica_logs', {
    orderByField: 'dataHora',
    orderDirection: 'desc'
  });

  const [localSugestoes, setLocalSugestoes] = useState<ModuloSugestao[]>(() => {
    try {
      const raw = localStorage.getItem('talos_patio_sugestoes_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const [localLogs, setLocalLogs] = useState<ModuloLog[]>(() => {
    try {
      const raw = localStorage.getItem('talos_patio_logs_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (firestoreSugestoes && firestoreSugestoes.length > 0) {
      setLocalSugestoes(firestoreSugestoes);
      try {
        localStorage.setItem('talos_patio_sugestoes_v1', JSON.stringify(firestoreSugestoes));
      } catch {}
    }
  }, [firestoreSugestoes]);

  useEffect(() => {
    if (firestoreLogs && firestoreLogs.length > 0) {
      setLocalLogs(firestoreLogs);
      try {
        localStorage.setItem('talos_patio_logs_v1', JSON.stringify(firestoreLogs));
      } catch {}
    }
  }, [firestoreLogs]);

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
        localStorage.setItem('talos_patio_logs_v1', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    try {
      await addLogFirestore(newLog, id);
    } catch (_) {}
  };

  const handleAddSugestao = async (sugestao: Omit<ModuloSugestao, 'id'> & { id?: string }) => {
    const id = sugestao.id || `sug-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`;
    const nova: ModuloSugestao = {
      ...sugestao,
      id
    };

    setLocalSugestoes(prev => {
      const updated = [nova, ...prev];
      try {
        localStorage.setItem('talos_patio_sugestoes_v1', JSON.stringify(updated));
      } catch {}
      return updated;
    });

    try {
      await addSugestaoFirestore(nova, id);
    } catch (_) {}

    registrarLog(
      'SUGESTAO',
      'Nova sugestão registrada no Pátio e Logística',
      `"${sugestao.sugestao.substring(0, 45)}..." | Onde: ${sugestao.ondeSeAplica}`
    );
  };

  const handleUpdateSugestao = async (id: string, updates: Partial<ModuloSugestao>) => {
    setLocalSugestoes(prev => {
      const updated = prev.map(s => s.id === id ? { ...s, ...updates } : s);
      try {
        localStorage.setItem('talos_patio_sugestoes_v1', JSON.stringify(updated));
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
        localStorage.setItem('talos_patio_sugestoes_v1', JSON.stringify(updated));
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
        localStorage.setItem('talos_patio_sugestoes_v1', JSON.stringify(updated));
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
      localStorage.removeItem('talos_patio_logs_v1');
    } catch {}

    for (const l of toDelete) {
      try {
        await deleteLogFirestore(l.id);
      } catch (_) {}
    }

    registrarLog('LIMPEZA', 'Histórico de auditoria do Pátio e Logística expurgado');
  };

  const pendentesSugestoesCount = useMemo(() => {
    return localSugestoes.filter(s => s.status === 'PENDENTE').length;
  }, [localSugestoes]);

  const [searchParams] = useSearchParams();

  const [acessoChecklist, setAcessoChecklist] = useState<PerfilAcessoChecklist>(() => {
    // 1. Checa parâmetro de rota ou sessão direta
    const param = searchParams.get('acesso') || searchParams.get('cargo') || sessionStorage.getItem('capri_target_checklist_acesso');
    if (param) {
      const clean = param.toLowerCase().replace('patio_checklist_', '').trim();
      const valid: PerfilAcessoChecklist = clean === 'operacao' ? 'armazem' : clean as any;
      if (['portaria', 'balanca', 'armazem', 'qualidade', 'logistica'].includes(valid)) {
        return valid;
      }
    }
    if (acessoRestrito) return acessoRestrito;
    try {
      const saved = localStorage.getItem(STORAGE_PATIO_KEYS.ACTIVE_CHECKLIST_ROLE);
      if (saved && allowedChecklists.includes(saved as any)) {
        return saved as any;
      }
    } catch (_) {}
    return allowedChecklists[0] || 'portaria';
  });

  const handledSearchParamsRef = React.useRef<string>('');

  // Sincroniza quando a rota ou a aba for solicitada externamente
  useEffect(() => {
    const searchString = searchParams.toString();
    const tabParam = searchParams.get('tab');
    const acessoParam = searchParams.get('acesso') || searchParams.get('cargo') || sessionStorage.getItem('capri_target_checklist_acesso');

    if (handledSearchParamsRef.current !== searchString || acessoParam) {
      handledSearchParamsRef.current = searchString;

      if (tabParam === 'checklists' || tabParam === 'checklist') {
        setActiveTab('checklists');
      }

      if (acessoParam) {
        sessionStorage.removeItem('capri_target_checklist_acesso');
        const clean = acessoParam.toLowerCase().replace('patio_checklist_', '').trim();
        const valid: PerfilAcessoChecklist = clean === 'operacao' ? 'armazem' : clean as any;
        if (['portaria', 'balanca', 'armazem', 'qualidade', 'logistica'].includes(valid)) {
          if (isAdmin || allowedChecklists.includes(valid)) {
            setAcessoChecklist(valid);
            setActiveTab('checklists');
          }
        }
      }
    }
  }, [searchParams, allowedChecklists, isAdmin]);

  useEffect(() => {
    if (acessoRestrito && acessoChecklist !== acessoRestrito) {
      setAcessoChecklist(acessoRestrito);
    }
  }, [acessoRestrito, acessoChecklist]);

  const [veiculoPreSelecionado, setVeiculoPreSelecionado] = useState<VeiculoPatio | null>(null);
  const [checklistModalAberto, setChecklistModalAberto] = useState<{ veiculo: VeiculoPatio; acesso: PerfilAcessoChecklist } | null>(null);
  const [isLoadingChecklistModal, setIsLoadingChecklistModal] = useState(false);

  // Estado dos Veículos no Pátio (LocalStorage)
  const [veiculos, setVeiculos] = useState<VeiculoPatio[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PATIO_KEYS.VEICULOS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error('Erro ao ler veículos do pátio do LocalStorage:', e);
    }
    return INITIAL_VEICULOS_PATIO_MOCK;
  });

  // Estado do Histórico de Motoristas para Auto-complete
  const [motoristas, setMotoristas] = useState<CadastroMotoristaHistorico[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PATIO_KEYS.MOTORISTAS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error('Erro ao ler histórico de motoristas:', e);
    }
    return INITIAL_MOTORISTAS_MOCK;
  });

  // Estado dos Checklists Salvos
  const [checklists, setChecklists] = useState<RegistroChecklistAcesso[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PATIO_KEYS.CHECKLISTS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.error('Erro ao ler checklists salvos:', e);
    }
    return [];
  });

  // Estado dos Documentos de Embarque
  const [documentos, setDocumentos] = useState<DocumentacaoEmbarque[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PATIO_KEYS.DOCUMENTACAO);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Garante que novos registros oficiais (como o documento finalizado por Beatriz hoje) sejam imediatamente integrados
          const existingIds = new Set(parsed.map(d => d.id));
          const novosMocks = INITIAL_DOCS_EMBARQUE_MOCK.filter(m => !existingIds.has(m.id));
          if (novosMocks.length > 0) {
            const merged = [...parsed, ...novosMocks]
              .map(sanearDatasDocumentoEmbarque)
              .sort(ordenarDocumentosCronologicamente);
            localStorage.setItem(STORAGE_PATIO_KEYS.DOCUMENTACAO, JSON.stringify(merged));
            return merged;
          }
          return parsed;
        }
      }
    } catch (e) {
      console.error('Erro ao ler documentos de embarque:', e);
    }
    return INITIAL_DOCS_EMBARQUE_MOCK;
  });

  // Sincronização em Tempo Real com Firestore + Migração de Registros Locais
  useEffect(() => {
    // 1. Ouve Documentação de Embarque da nuvem
    const unsubDocs = subscribePatioDocumentos(remotos => {
      setDocumentos(remotos);
    });

    // 2. Ouve Fila de Veículos da nuvem
    const unsubVeiculos = subscribePatioVeiculos(remotos => {
      setVeiculos(remotos);
    });

    // 3. Ouve Checklists de Acesso da nuvem
    const unsubChecklists = subscribePatioChecklists(remotos => {
      setChecklists(remotos);
    });

    // 4. Ouve Histórico de Motoristas da nuvem
    const unsubMotoristas = subscribePatioMotoristas(remotos => {
      setMotoristas(remotos);
    });

    // Migração de segurança: se o Luís já salvou documentos no PC, sobe para o Firestore imediatamente
    try {
      const raw = localStorage.getItem(STORAGE_PATIO_KEYS.DOCUMENTACAO);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          sincronizarPendenciasLocaisParaNuvem(parsed);
        }
      }
    } catch (_) {}

    return () => {
      unsubDocs();
      unsubVeiculos();
      unsubChecklists();
      unsubMotoristas();
    };
  }, []);

  // Sincronização LocalStorage (Cache offline)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PATIO_KEYS.VEICULOS, JSON.stringify(veiculos));
    } catch (_) {}
  }, [veiculos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PATIO_KEYS.MOTORISTAS, JSON.stringify(motoristas));
    } catch (_) {}
  }, [motoristas]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PATIO_KEYS.CHECKLISTS, JSON.stringify(checklists));
    } catch (_) {}
  }, [checklists]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PATIO_KEYS.DOCUMENTACAO, JSON.stringify(documentos));
    } catch (_) {}
  }, [documentos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PATIO_KEYS.ACTIVE_TAB, activeTab);
    } catch (_) {}
  }, [activeTab]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PATIO_KEYS.ACTIVE_CHECKLIST_ROLE, acessoChecklist);
    } catch (_) {}
  }, [acessoChecklist]);

  // Manipuladores de Veículos com Persistência Cloud
  const handleAdicionarVeiculo = (novo: VeiculoPatio) => {
    setVeiculos(prev => [novo, ...prev]);
    salvarVeiculoFirestore(novo).catch(err => {
      console.warn('Erro ao salvar veículo no Firestore:', err);
    });
    notificarNovaEntradaPatio(novo).catch(err => {
      console.warn('Erro ao disparar notificação setorial de entrada:', err);
    });
    registrarLog('CRIACAO', `Veículo ${novo.placa} adicionado ao Pátio`, `Motorista: ${novo.motorista} | Operação: ${novo.operacao} | Status: ${novo.status}`);
  };

  const handleAtualizarVeiculo = (atualizado: VeiculoPatio) => {
    setVeiculos(prev => prev.map(v => (v.id === atualizado.id ? atualizado : v)));
    salvarVeiculoFirestore(atualizado).catch(err => {
      console.warn('Erro ao atualizar veículo no Firestore:', err);
    });
    registrarLog('EDICAO', `Veículo ${atualizado.placa} atualizado`, `Status: ${atualizado.status} | Doca: ${atualizado.doca || 'N/A'}`);
  };

  const handleRemoverVeiculo = (id: string) => {
    const vRemovido = veiculos.find(v => v.id === id);
    setVeiculos(prev => prev.filter(v => v.id !== id));
    excluirVeiculoFirestore(id).catch(err => {
      console.warn('Erro ao excluir veículo do Firestore:', err);
    });
    registrarLog('EXCLUSAO', `Veículo ${vRemovido?.placa || id} removido do Pátio`, `Motorista: ${vRemovido?.motorista || 'N/A'}`);
  };

  const handleRegistrarMotorista = (novoMotorista: CadastroMotoristaHistorico) => {
    setMotoristas(prev => {
      const semDuplicado = prev.filter(m => 
        m.placa.toUpperCase() !== novoMotorista.placa.toUpperCase() &&
        m.motorista.toLowerCase() !== novoMotorista.motorista.toLowerCase()
      );
      const atualizados = [novoMotorista, ...semDuplicado];
      try {
        localStorage.setItem(STORAGE_PATIO_KEYS.MOTORISTAS, JSON.stringify(atualizados));
      } catch (_) {}
      return atualizados;
    });
    salvarMotoristaFirestore(novoMotorista).catch(err => {
      console.warn('Erro ao salvar motorista no Firestore:', err);
    });
  };

  const handleSalvarChecklist = async (registro: RegistroChecklistAcesso) => {
    const isEdicao = checklists.some(c => c.id === registro.id);
    const registroComTimestamp = {
      ...registro,
      atualizadoEm: new Date().toISOString()
    };

    try {
      await savePatioChecklistToTurso(registroComTimestamp);
    } catch (err: any) {
      const errMsg = err?.message || 'Erro de permissão ou conexão ao salvar o checklist no banco Turso.';
      console.error('Erro ao persistir checklist no Turso:', err);
      alert(`Não foi possível salvar as alterações do checklist:\n\n${errMsg}`);
      return;
    }

    setChecklists(prev => {
      const existe = prev.some(c => c.id === registro.id);
      if (existe) {
        return prev.map(c => c.id === registro.id ? registro : c);
      }
      return [registro, ...prev];
    });

    const vAlvo = veiculos.find(v => v.id === registro.veiculoId || (registro.placa && v.placa.toUpperCase() === registro.placa.toUpperCase()));
    notificarConclusaoChecklist(registro, vAlvo).catch(err => {
      console.warn('Erro ao disparar notificação de transição de checklist:', err);
    });

    registrarLog('EDICAO', `Checklist de ${registro.acesso.toUpperCase()} ${isEdicao ? 'atualizado' : 'concluído'}`, `Veículo ID: ${registro.veiculoId || 'Geral'} | Reprovação Bloqueante: ${registro.bloqueanteReprovado ? 'SIM' : 'NÃO'}`);

    let proximaEtapaAutomatica: StatusEtapaPatio | null = null;
    let veiculoPlacaNotif = registro.placa || 'Veículo';

    const veiculosAtualizadosParaSalvar: VeiculoPatio[] = [];
    setVeiculos(prev =>
      prev.map(v => {
        const isMatch = v.id === registro.veiculoId || (registro.placa && v.placa.toUpperCase() === registro.placa.toUpperCase());
        if (!isMatch) return v;

        veiculoPlacaNotif = v.placa;
        const agora = new Date();
        const horaAtual = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
        const dataAtual = agora.toISOString().slice(0, 10);

        let novoStatus = v.status;

        // Se NÃO houve reprovação bloqueante, avança automaticamente a etapa conforme o fluxo
        if (!registro.bloqueanteReprovado) {
          if (registro.acesso === 'portaria' && v.status === 'Portaria') {
            if (isOperacaoContainer(v.operacao)) {
              novoStatus = 'Armazém';
              proximaEtapaAutomatica = 'Armazém';
            } else {
              novoStatus = 'Balança';
              proximaEtapaAutomatica = 'Balança';
            }
          } else if (registro.acesso === 'balanca' && v.status === 'Balança') {
            novoStatus = (v.embarcadorExigeValidacao || v.operacao === 'Recebimento Próprio') ? 'Qualidade' : 'Armazém';
            proximaEtapaAutomatica = novoStatus;
          } else if (registro.acesso === 'qualidade' && v.status === 'Qualidade') {
            novoStatus = 'Armazém';
            proximaEtapaAutomatica = 'Armazém';
          } else if (registro.acesso === 'armazem' && v.status === 'Armazém') {
            novoStatus = 'Liberação';
            proximaEtapaAutomatica = 'Liberação';
          } else if (registro.acesso === 'logistica' && (v.status === 'Liberação' || v.status === 'Portaria')) {
            novoStatus = 'Finalizado';
            proximaEtapaAutomatica = 'Finalizado';
          }
        }

        const historicoAtualizado = [
          ...(v.auditoriaHistorico || []),
          {
            etapa: novoStatus,
            responsavel: registro.responsavel,
            dataHora: `${dataAtual} ${horaAtual}`,
            transicao: proximaEtapaAutomatica 
              ? `Avanço automático após Checklist de ${registro.acesso.toUpperCase()} concluído` 
              : `Checklist de ${registro.acesso.toUpperCase()} ${isEdicao ? 'atualizado' : 'registrado'}`,
            observacao: registro.observacaoGeral
          }
        ];

        // Mesclar fotos salvas no checklist com as fotos persistidas do veículo
        const fotosRegistro = registro.fotos || [];
        const fotosVeiculoAtuais = v.fotos || [];
        const novasFotosParaVeiculo = fotosRegistro.filter(
          fr => !fotosVeiculoAtuais.some(fv => fv.id === fr.id)
        );
        const fotosAtualizadas = [...fotosVeiculoAtuais, ...novasFotosParaVeiculo];

        const veiculoAtualizado: VeiculoPatio = {
          ...v,
          status: novoStatus,
          dataSaida: novoStatus === 'Finalizado' ? (v.dataSaida || dataAtual) : v.dataSaida,
          horaSaida: novoStatus === 'Finalizado' ? (v.horaSaida || horaAtual) : v.horaSaida,
          checklistsConcluidos: {
            ...v.checklistsConcluidos,
            [registro.acesso]: !registro.bloqueanteReprovado
          },
          fotos: fotosAtualizadas,
          bloqueado: registro.bloqueanteReprovado ? true : v.bloqueado,
          motivoBloqueio: registro.bloqueanteReprovado
            ? `Reprovado no Checklist de ${registro.acesso}`
            : v.motivoBloqueio,
          auditoriaHistorico: historicoAtualizado
        };

        veiculosAtualizadosParaSalvar.push(veiculoAtualizado);
        return veiculoAtualizado;
      })
    );

    for (const vUpd of veiculosAtualizadosParaSalvar) {
      await savePatioVeiculoToTurso(vUpd).catch(err => {
        console.warn('Erro ao sincronizar status do veículo no Turso:', err);
      });
    }

    if (proximaEtapaAutomatica) {
      alert(`Checklist de ${registro.acesso.toUpperCase()} concluído com sucesso!\n\nO veículo ${veiculoPlacaNotif} avançou automaticamente para a próxima etapa: ${proximaEtapaAutomatica}.`);
    } else {
      alert(isEdicao ? 'Checklist atualizado e salvo com sucesso no Turso!' : 'Checklist salvo e sincronizado no Turso com sucesso!');
    }

    // Fecha o modal e mantém o Pátio Inteiro atualizado
    setChecklistModalAberto(null);
    setVeiculoPreSelecionado(null);
    setActiveTab('patio');
  };

  const handleSalvarDocumento = useCallback(async (doc: DocumentacaoEmbarque) => {
    setDocumentos(prev => {
      const existe = prev.some(d => d.id === doc.id);
      const atualizados = existe ? prev.map(d => (d.id === doc.id ? doc : d)) : [doc, ...prev];
      try {
        localStorage.setItem(STORAGE_PATIO_KEYS.DOCUMENTACAO, JSON.stringify(atualizados));
      } catch (_) {}
      return atualizados;
    });

    registrarLog(
      'EDICAO',
      `Documentação ${doc.movementType} (Contrato: ${doc.contract || 'N/A'})`,
      `Caminhão: ${doc.truck || 'N/A'} | Motorista: ${doc.driver || 'N/A'}`
    );

    try {
      await salvarDocumentoFirestore(doc);
    } catch (err) {
      console.warn('Erro ao salvar documento no Firestore:', err);
    }
  }, []);

  const handleExcluirDocumento = useCallback(async (id: string, motivo?: string) => {
    // 1. Validação estrita de autorização
    const canDelete = isAdmin || isLogisticaRole || hasPermission(user, 'patio_logistica', 'delete') || hasPermission(user, 'patio_documentacao', 'delete') || canDoc;
    if (!canDelete) {
      alert('Acesso negado: Você não possui permissão para excluir documentos de embarque.');
      return;
    }

    const docAlvo = documentos.find(d => d.id === id);
    const usuarioNome = user?.name || user?.displayName || user?.username || 'Usuário';

    // 2. Remove do estado local ativo
    setDocumentos(prev => {
      const atualizados = prev.filter(d => d.id !== id);
      try {
        localStorage.setItem(STORAGE_PATIO_KEYS.DOCUMENTACAO, JSON.stringify(atualizados));
      } catch (_) {}
      return atualizados;
    });

    // 3. Executa exclusão lógica segura na nuvem (Firestore + Turso)
    try {
      await excluirDocumentoFirestore(id, {
        usuario: usuarioNome,
        motivo: motivo || 'Exclusão confirmada na área de Documentação de Embarque',
        exclusaoLogica: true
      });
    } catch (err) {
      console.warn('Erro ao excluir documento da nuvem:', err);
    }

    // 4. Registra histórico/auditoria completo e rastreável
    const contratoTxt = docAlvo?.contract ? `Contrato: ${docAlvo.contract}` : 'Sem contrato';
    const containerTxt = docAlvo?.container ? `Contêiner: ${docAlvo.container}` : 'Sem contêiner';
    const placaTxt = docAlvo?.truck ? `Placa: ${docAlvo.truck}` : 'Sem placa';
    const statusTxt = docAlvo?.status || 'rascunho';

    registrarLog(
      'EXCLUSAO',
      `Documentação de embarque excluída por ${usuarioNome} (${contratoTxt} | ${containerTxt} | ${placaTxt})`,
      `ID: ${id} | Status: ${statusTxt} | Motivo: ${motivo || 'Exclusão manual autorizada'}`
    );
  }, [user, isAdmin, isLogisticaRole, canDoc, documentos]);

  const handleNavegarParaChecklist = async (veiculo: VeiculoPatio, etapaNome?: string) => {
    const mapaEtapas: Record<string, PerfilAcessoChecklist> = {
      portaria: 'portaria',
      balanca: 'balanca',
      armazem: 'armazem',
      qualidade: 'qualidade',
      liberacao: 'logistica',
      logistica: 'logistica',
      finalizado: 'logistica'
    };

    const chave = (etapaNome || veiculo.status || 'portaria')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim();

    let target: PerfilAcessoChecklist = mapaEtapas[chave] || 'portaria';
    if (!mapaEtapas[chave]) {
      if (chave.includes('balanca')) target = 'balanca';
      else if (chave.includes('armazem')) target = 'armazem';
      else if (chave.includes('qualidade')) target = 'qualidade';
      else if (chave.includes('logistica') || chave.includes('liberacao') || chave.includes('finalizado')) target = 'logistica';
      else target = 'portaria';
    }

    if (!isAdmin && !allowedChecklists.includes(target)) {
      alert(`Acesso negado: seu perfil não possui permissão para abrir ou editar o checklist do setor "${target.toUpperCase()}".`);
      return;
    }

    setAcessoChecklist(target);
    setVeiculoPreSelecionado(veiculo);
    setChecklistModalAberto({ veiculo, acesso: target });
    setIsLoadingChecklistModal(true);

    try {
      const remotos = await fetchPatioChecklistsFromTurso();
      if (Array.isArray(remotos) && remotos.length > 0) {
        setChecklists(remotos);
      }
    } catch (err) {
      console.warn('[PatioLogistica] Aviso ao buscar checklists atualizados no Turso:', err);
    } finally {
      setIsLoadingChecklistModal(false);
    }
  };

  const tabsConfig = useMemo(() => {
    const tabs: Array<{
      id: 'patio' | 'checklists' | 'documentacao' | 'regras' | 'sugestoes' | 'logs';
      label: string;
      icon: any;
      badge?: number;
      disabled?: boolean;
      highlightPulse?: boolean;
      pulseTone?: 'amber' | 'emerald' | 'teal';
    }> = [];

    // 1. Aba de Pátio / Fila
    if (canPatio) {
      tabs.push({
        id: 'patio',
        label: isPortariaRole ? 'Controle de Pátio' : (isBalancaRole || isQualidadeRole ? 'Fila do Pátio' : 'Gerenciamento do Pátio'),
        icon: Truck
      });
    }

    // 2. Aba de Checklists (com identificação precisa)
    if (canChecklists) {
      const singleRole = allowedChecklists.length === 1 ? allowedChecklists[0] : null;
      const isPortariaTab = singleRole === 'portaria' || isPortariaRole;
      const label = singleRole === 'portaria' ? 'Checklist da Portaria'
        : singleRole === 'balanca' ? 'Checklist da Balança'
        : singleRole === 'armazem' ? 'Checklist do Armazém'
        : singleRole === 'qualidade' ? 'Checklist da Qualidade'
        : singleRole === 'logistica' ? 'Checklist da Logística'
        : 'Checklists por Acesso';

      tabs.push({
        id: 'checklists',
        label,
        icon: ClipboardCheck
      });
    }

    // 3. Aba de Documentação de Embarque
    if (canDoc) {
      tabs.push({
        id: 'documentacao',
        label: 'Documentação de Embarque',
        icon: FileText,
        highlightPulse: true,
        pulseTone: 'teal'
      });
    }

    // 4. Regras, Sugestões e Auditoria (para administradores ou analistas de logística)
    if (isAdmin || isLogisticaRole) {
      tabs.push({ id: 'regras', label: 'Regras do Fluxo Piloto', icon: BookOpen });
      tabs.push({ id: 'sugestoes', label: 'Sugestões', icon: Lightbulb, badge: pendentesSugestoesCount || undefined });
      tabs.push({ id: 'logs', label: 'Logs', icon: FileText, badge: localLogs.length || undefined });
    }

    // Fallback de segurança se nenhuma aba tiver sido configurada
    if (tabs.length === 0) {
      tabs.push({ id: 'patio', label: 'Controle de Pátio', icon: Truck });
    }

    return tabs;
  }, [canPatio, canChecklists, canDoc, allowedChecklists, isPortariaRole, isBalancaRole, isQualidadeRole, isAdmin, isLogisticaRole, pendentesSugestoesCount, localLogs.length]);

  useEffect(() => {
    if (!user) return;
    const idsValidos = tabsConfig.map(t => t.id);
    if (!idsValidos.includes(activeTab)) {
      setActiveTab(idsValidos[0] as any);
    }
  }, [tabsConfig, activeTab, user]);

  const renderContent = () => (
    <>
      <ModuleTabs
        tabs={tabsConfig}
        activeTab={activeTab}
        onChange={tabId => {
          setActiveTab(tabId as any);
          setVeiculoPreSelecionado(null);
        }}
        themeColor="teal"
        size="lg"
      />

      <div className="mt-4">
        {activeTab === 'patio' && (
          <PatioGestaoTab
            veiculos={veiculos}
            motoristasHistorico={motoristas}
            onAdicionarVeiculo={handleAdicionarVeiculo}
            onAtualizarVeiculo={handleAtualizarVeiculo}
            onRemoverVeiculo={handleRemoverVeiculo}
            onRegistrarMotorista={handleRegistrarMotorista}
            onNavegarParaChecklist={handleNavegarParaChecklist}
          />
        )}

        {activeTab === 'checklists' && (
          <ChecklistsAcessoTab
            veiculos={veiculos}
            checklistsSalvos={checklists}
            acessoAtivo={acessoChecklist}
            onSelecionarAcesso={setAcessoChecklist}
            onSalvarChecklist={handleSalvarChecklist}
            veiculoPreSelecionado={veiculoPreSelecionado}
            allowedAcessos={allowedChecklists}
            onAdicionarVeiculo={handleAdicionarVeiculo}
            motoristasHistorico={motoristas}
            onRegistrarMotorista={handleRegistrarMotorista}
          />
        )}

        {activeTab === 'documentacao' && canDoc && (
          <DocumentacaoEmbarqueTab
            documentos={documentos}
            onSalvarDocumento={handleSalvarDocumento}
            onExcluirDocumento={handleExcluirDocumento}
            veiculosPatio={veiculos}
            canDeleteDocumento={isAdmin || isLogisticaRole || hasPermission(user, 'patio_logistica', 'delete') || hasPermission(user, 'patio_documentacao', 'delete')}
          />
        )}

        {activeTab === 'regras' && <RegrasFluxoTab />}

        {activeTab === 'sugestoes' && (
          <ModuloSugestoesTab
            sugestoes={localSugestoes}
            onAddSugestao={handleAddSugestao}
            onUpdateSugestao={handleUpdateSugestao}
            onDeleteSugestao={handleDeleteSugestao}
            onBatchDeleteSugestoes={handleBatchDeleteSugestoes}
            ondeSeAplicaPresets={PATIO_ONDE_SE_APLICA_PRESETS}
            areaName="Pátio e Logística (CapriFlow)"
            themeColor="teal"
            onRegistrarLog={registrarLog}
          />
        )}

        {activeTab === 'logs' && (
          <ModuloLogsTab
            logs={localLogs}
            onClearLogs={handleClearLogs}
            areaName="Pátio e Logística (CapriFlow)"
            themeColor="teal"
          />
        )}
      </div>

      {/* Modal Compartilhado de Checklist (Portal no document.body para garantir abertura acima de qualquer z-index) */}
      {checklistModalAberto && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-150"
          onClick={() => {
            setChecklistModalAberto(null);
            setVeiculoPreSelecionado(null);
          }}
        >
          <div
            className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30 shrink-0">
                  <ClipboardCheck size={20} />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                    Checklist de {checklistModalAberto.acesso.toUpperCase()} — {checklistModalAberto.veiculo.placa}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {checklistModalAberto.veiculo.motorista} · Etapa: {checklistModalAberto.veiculo.status}
                    {isLoadingChecklistModal ? ' · Sincronizando Turso...' : ''}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setChecklistModalAberto(null);
                  setVeiculoPreSelecionado(null);
                }}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
                aria-label="Fechar Checklist"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto flex-1">
              <ChecklistsAcessoTab
                veiculos={veiculos}
                checklistsSalvos={checklists}
                acessoAtivo={checklistModalAberto.acesso}
                onSelecionarAcesso={(novoAcesso) => {
                  if (isAdmin || allowedChecklists.includes(novoAcesso)) {
                    setChecklistModalAberto(prev => prev ? { ...prev, acesso: novoAcesso } : null);
                  }
                }}
                onSalvarChecklist={handleSalvarChecklist}
                veiculoPreSelecionado={checklistModalAberto.veiculo}
                apenasAcesso={isAdmin ? undefined : checklistModalAberto.acesso}
                allowedAcessos={allowedChecklists}
                onAdicionarVeiculo={handleAdicionarVeiculo}
                motoristasHistorico={motoristas}
                onRegistrarMotorista={handleRegistrarMotorista}
              />
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );

  if (embedMode) {
    return <div className="space-y-4">{renderContent()}</div>;
  }

  return (
    <div className="min-h-screen bg-[#0B111A]">
      <ModuleContainer>
        {/* Module Banner Oficial (Fundo Sólido Limpo) */}
        <ModuleBanner
          title="Pátio e Logística (CapriFlow)"
          subtitle="Gerenciamento individual de pátio, fila ao vivo de caminhões, checklists por setor e documentação de embarque."
          badgeText="CapriFlow Integrado"
          icon={<Truck size={24} />}
          themeColor="teal"
          solidBackground
        />

        {/* Breadcrumb Contextual */}
        <div className="flex items-center gap-2 text-xs text-slate-400 my-2 font-medium">
          <span>Módulo</span>
          <span>/</span>
          <span className="text-teal-400 font-semibold">Pátio e Logística</span>
          <span>/</span>
          <span className="text-slate-200 capitalize">
            {tabsConfig.find(t => t.id === activeTab)?.label || activeTab}
          </span>
        </div>

        {renderContent()}
      </ModuleContainer>
    </div>
  );
};

export default PatioLogisticaModuleView;
