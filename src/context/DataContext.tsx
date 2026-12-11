
import React, { createContext, useState, useEffect, useContext, useMemo, useCallback, useRef } from 'react';
import { fetchUsersFromTurso, mergeUsersWithTurso } from '../services/userAccessService';
import { fetchSystemAuditLogsFromTurso, logSystemEvent } from '../services/systemLogService';
import { saveCollectionDocToTurso, deleteCollectionDocFromTurso } from '../services/tursoService';
import { Ticket, Asset, AppUser, AuditLog, InventoryItem, MaintenancePlan, Project, RecycledItem, UserRole, Guia, Boletim } from '../types';
import { PAGE_SIZE } from '../constants';
import { useAuth } from './AuthContext';
import { getSafeDate } from '../utils';

interface DataContextType {
  dataLoading: boolean;
  tickets: Ticket[];
  capricornioAssets: Asset[]; // New state for test view assets
  users: AppUser[];
  auditLogs: AuditLog[];
  inventory: InventoryItem[];
  maintenancePlans: MaintenancePlan[];
  projects: Project[];
  recycledItems: RecycledItem[];
  guias: Guia[];
  testGuias: Guia[]; // New isolated state for Test View
  boletins: Boletim[];
  dashboardStats: any;
  sidebarCounts: any;

  // Generic states for generic models
  almoxarifado: any[];
  ordensServico: any[];
  planoAcao: any[];
  inventarioPatrimonial: any[];
  horasExtras: any[];
  absenteismo: any[];
  ferias: any[];
  movimentacaoCarga: any[];
  cafeTerceiros: any[];
  consumoGlp: any[];
  fog: any[];

  logAction: (action: string, details?: Record<string, any>) => void;
  loadMore: (collection: 'tickets' | 'users' | 'auditLogs' | 'inventory' | 'maintenancePlans') => void;
  hasMore: (collection: 'tickets' | 'users' | 'auditLogs' | 'inventory' | 'maintenancePlans') => boolean;

  // Generic CRUD
  createDocument: (collectionName: string, id: string | null, data: any) => Promise<string>;
  updateDocument: (collectionName: string, id: string, data: any) => Promise<void>;
  deleteDocument: (collectionName: string, id: string) => Promise<void>;
}

const DataContext = createContext<DataContextType | undefined>(undefined);

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [dataLoading, setDataLoading] = useState(true);

  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [ticketLimit, setTicketLimit] = useState(PAGE_SIZE);
  const [hasMoreTickets, setHasMoreTickets] = useState(true);

  const [capricornioAssets, setCapricornioAssets] = useState<Asset[]>([]);

  const [users, setUsers] = useState<AppUser[]>([]);
  const firebaseUsersRef = useRef<AppUser[]>([]);
  const tursoUsersRef = useRef<AppUser[]>([]);
  const [userLimit, setUserLimit] = useState(200);
  const [hasMoreUsers, setHasMoreUsers] = useState(false);

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditLogLimit, setAuditLogLimit] = useState(1000);
  const [hasMoreAuditLogs, setHasMoreAuditLogs] = useState(true);

  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [inventoryLimit, setInventoryLimit] = useState(PAGE_SIZE);
  const [hasMoreInventory, setHasMoreInventory] = useState(true);

  const [maintenancePlans, setMaintenancePlans] = useState<MaintenancePlan[]>([]);
  const [maintenancePlanLimit, setMaintenancePlanLimit] = useState(PAGE_SIZE);
  const [hasMoreMaintenancePlans, setHasMoreMaintenancePlans] = useState(true);

  const [projects, setProjects] = useState<Project[]>([]);
  const [recycledItems, setRecycledItems] = useState<RecycledItem[]>([]);
  const [guias, setGuias] = useState<Guia[]>([]);
  const [testGuias, setTestGuias] = useState<Guia[]>([]); // New state
  const [boletins, setBoletins] = useState<Boletim[]>([]);

  // Generic generic states
  const [almoxarifado, setAlmoxarifado] = useState<any[]>([]);
  const [ordensServico, setOrdensServico] = useState<any[]>([]);
  const [planoAcao, setPlanoAcao] = useState<any[]>([]);
  const [inventarioPatrimonial, setInventarioPatrimonial] = useState<any[]>([]);
  const [horasExtras, setHorasExtras] = useState<any[]>([]);
  const [absenteismo, setAbsenteismo] = useState<any[]>([]);
  const [ferias, setFerias] = useState<any[]>([]);
  const [movimentacaoCarga, setMovimentacaoCarga] = useState<any[]>([]);
  const [cafeTerceiros, setCafeTerceiros] = useState<any[]>([]);
  const [consumoGlp, setConsumoGlp] = useState<any[]>([]);
  const [fog, setFog] = useState<any[]>([]);

  const userRole = user?.role;
  const userEmail = user?.email;

  useEffect(() => {
    if (!user || (!user.id && !user.username && !user.email)) {
      setDataLoading(false);
      setTickets([]);
      setCapricornioAssets([]);
      setUsers([]);
      setAuditLogs([]);
      setInventory([]);
      setMaintenancePlans([]);
      setProjects([]);
      setRecycledItems([]);
      setGuias([]);
      setTestGuias([]);
      setBoletins([]);

      setAlmoxarifado([]);
      setOrdensServico([]);
      setPlanoAcao([]);
      setInventarioPatrimonial([]);
      setHorasExtras([]);
      setAbsenteismo([]);
      setFerias([]);
      setMovimentacaoCarga([]);
      setCafeTerceiros([]);
      setConsumoGlp([]);
      setFog([]);
      return;
    }

    setDataLoading(true);
    const unsubs: (() => void)[] = [];

    // Otimização de Performance: As coleções de módulos operacionais são carregadas sob demanda (lazy load)
    // ao invés de ler todo o banco na inicialização do sistema.

    let receivedFirstBatch = false;
    const markBatchLoaded = () => {
      if (!receivedFirstBatch) {
        receivedFirstBatch = true;
        setDataLoading(false);
      }
    };

    // Subscrição da Lixeira desativada (módulo removido conforme diretriz global)
    setRecycledItems([]);

    // Inscrição de usuários para todo o sistema (mesclando fonte autoritativa do Turso sobre Firestore legado)
    const syncTursoUsers = async () => {
      const tursoList = await fetchUsersFromTurso();
      if (tursoList.length > 0) {
        tursoUsersRef.current = tursoList;
        setUsers(mergeUsersWithTurso(firebaseUsersRef.current, tursoUsersRef.current));
      }
      markBatchLoaded();
    };

    void syncTursoUsers();

    const handlePermissionsUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (detail?.userId && Array.isArray(detail.allowedModules)) {
        const updatedPatch: AppUser = {
          ...(detail.updates || {}),
          id: detail.userId,
          allowedModules: detail.allowedModules,
          specialCapabilities: detail.specialCapabilities || [],
          permissions: detail.permissions || {},
          useCustomPermissions: true
        } as AppUser;

        const nextTurso = [...tursoUsersRef.current];
        const idx = nextTurso.findIndex(u => u.id === detail.userId);
        if (idx !== -1) {
          nextTurso[idx] = { ...nextTurso[idx], ...updatedPatch };
        } else {
          nextTurso.push(updatedPatch);
        }
        tursoUsersRef.current = nextTurso;
        setUsers(mergeUsersWithTurso(firebaseUsersRef.current, tursoUsersRef.current));
      }
      void syncTursoUsers();
    };

    const handleUserDeleted = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      const delId = String(detail?.userId || '').trim();
      const delUsername = String(detail?.username || '').trim().toLowerCase().replace(/^@+/, '');
      if (!delId && !delUsername) return;

      const keepUser = (u: AppUser) => {
        if (delId && u.id === delId) return false;
        const uname = String(u.username || '').trim().toLowerCase().replace(/^@+/, '');
        if (delUsername && uname === delUsername) return false;
        return true;
      };

      tursoUsersRef.current = tursoUsersRef.current.filter(keepUser);
      firebaseUsersRef.current = firebaseUsersRef.current.filter(keepUser);
      setUsers(prev => prev.filter(keepUser));
      void syncTursoUsers();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('capri_permissions_updated', handlePermissionsUpdated);
      window.addEventListener('capri_user_deleted', handleUserDeleted);
    }

    if (userRole === 'admin') {
      void fetchSystemAuditLogsFromTurso(auditLogLimit).then(d => {
        setAuditLogs(d);
        setHasMoreAuditLogs(d.length >= auditLogLimit);
      }).catch(() => {});
    }

    // Timeout de segurança resiliente para garantir que o loading termine sem travar a interface
    const safetyTimer = setTimeout(() => {
      setDataLoading(false);
    }, 1200);

    return () => {
      clearTimeout(safetyTimer);
      if (typeof window !== 'undefined') {
        window.removeEventListener('capri_permissions_updated', handlePermissionsUpdated);
        window.removeEventListener('capri_user_deleted', handleUserDeleted);
      }
      unsubs.forEach(unsub => unsub());
    };
  }, [user?.id, userRole, userEmail, ticketLimit, userLimit, auditLogLimit, inventoryLimit, maintenancePlanLimit]);

  const logAction = useCallback((action: string, details?: Record<string, any>) => {
    const actor = userEmail || user?.username || user?.name || 'sistema';
    void logSystemEvent({
      action,
      username: actor,
      userName: user?.name || actor,
      details
    });
  }, [userEmail, user?.username, user?.name]);

  const loadMore = (collection: 'tickets' | 'users' | 'auditLogs' | 'inventory' | 'maintenancePlans') => {
    switch (collection) {
      case 'tickets': setTicketLimit(p => p + PAGE_SIZE); break;
      case 'users': setUserLimit(p => p + 50); break;
      case 'auditLogs': setAuditLogLimit(p => p + 50); break;
      case 'inventory': setInventoryLimit(p => p + PAGE_SIZE); break;
      case 'maintenancePlans': setMaintenancePlanLimit(p => p + PAGE_SIZE); break;
    }
  };

  const hasMore = (collection: 'tickets' | 'users' | 'auditLogs' | 'inventory' | 'maintenancePlans') => {
    switch (collection) {
      case 'tickets': return hasMoreTickets;
      case 'users': return hasMoreUsers;
      case 'auditLogs': return hasMoreAuditLogs;
      case 'inventory': return hasMoreInventory;
      case 'maintenancePlans': return hasMoreMaintenancePlans;
    }
  };

  const dashboardStats = useMemo(() => {
    const open = tickets.filter(t => t.status === 'ABERTO').length;
    const inProgress = tickets.filter(t => t.status === 'EM_ANDAMENTO').length;
    const done = tickets.filter(t => t.status === 'FINALIZADA').length;
    const completionRate = tickets.length ? Math.round((done / tickets.length) * 100) : 0;
    const overdue = tickets.filter(t => t.status !== 'FINALIZADA' && t.dueDate && getSafeDate(t.dueDate) < new Date()).length;

    const completedTickets = tickets.filter(t => t.status === 'FINALIZADA' && t.createdAt && t.updatedAt);
    const totalRepairTimeMs = completedTickets.reduce((acc, t) => {
      return acc + (getSafeDate(t.updatedAt).getTime() - getSafeDate(t.createdAt).getTime());
    }, 0);
    const mttr = completedTickets.length > 0 ? totalRepairTimeMs / completedTickets.length : 0;

    // MTBF: Mean Time Between Failures (for corrective maintenance)
    const correctiveTickets = tickets
      .filter(t => t.maintenanceType === 'corretiva')
      .sort((a, b) => getSafeDate(a.createdAt).getTime() - getSafeDate(b.createdAt).getTime());

    let totalTimeBetween = 0;
    for (let i = 1; i < correctiveTickets.length; i++) {
      totalTimeBetween += getSafeDate(correctiveTickets[i].createdAt).getTime() - getSafeDate(correctiveTickets[i - 1].createdAt).getTime();
    }
    const avgTimeBetween = correctiveTickets.length > 1 ? totalTimeBetween / (correctiveTickets.length - 1) : 0;


    return { open, inProgress, done, completionRate, overdue, mttr, avgTimeBetween };
  }, [tickets]);

  const sidebarCounts = useMemo(() => {
    return {
      tickets: tickets.filter(t => t.status !== 'FINALIZADA').length,
      preventive: tickets.filter(t => t.maintenanceType === 'preventiva' && t.status !== 'FINALIZADA').length,
      plans: maintenancePlans.length,
      inventory: inventory.length,
      projects: projects.filter(p => p.status !== 'COMPLETED').length,
      guias: guias.filter(g => g.status !== 'concluida').length,
    };
  }, [tickets, maintenancePlans, inventory, projects, guias]);

  const value = {
    dataLoading,
    tickets,
    capricornioAssets,
    users,
    auditLogs,
    inventory,
    maintenancePlans,
    projects,
    recycledItems,
    guias,
    testGuias,
    boletins,
    dashboardStats,
    sidebarCounts,

    // Generic states
    almoxarifado,
    ordensServico,
    planoAcao,
    inventarioPatrimonial,
    horasExtras,
    absenteismo,
    ferias,
    movimentacaoCarga,
    cafeTerceiros,
    consumoGlp,
    fog,

    logAction,
    loadMore,
    hasMore,

    // Generic CRUD (Turso)
    createDocument: async (collectionName: string, id: string, data: any) => {
      const docId = id || data?.id || `${collectionName}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await saveCollectionDocToTurso(collectionName, docId, { ...(data || {}), id: docId });
      return docId;
    },
    updateDocument: async (collectionName: string, docId: string, data: Record<string, any>) => {
      await saveCollectionDocToTurso(collectionName, docId, { ...data, id: docId });
    },
    deleteDocument: async (collectionName: string, docId: string) => {
      await deleteCollectionDocFromTurso(collectionName, docId);
    },
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

export const useData = () => {
  const context = useContext(DataContext);
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider');
  }
  return context;
};
