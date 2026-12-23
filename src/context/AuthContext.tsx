// src/context/AuthContext.tsx - Provedor Oficial de Autenticação e Controle de Sessão CAPRI NEXUS
import React, { createContext, useState, useContext, useCallback, useEffect } from 'react';
import { AppUser, UserRole } from '../types';
import { systemSyncService } from '../services/systemSyncService';
import { sessionRestoreService } from '../services/sessionRestoreService';
import {
  convertAllowedModulesToPermissions,
  getOperationalModules,
  fetchUserFromTursoByIdentity,
  effectiveAccess
} from '../services/userAccessService';
import { isAdminOrMaster, isMasterAdmin } from '../rbac';
import { logSystemEvent } from '../services/systemLogService';

/**
 * Garante sessão autenticada real no Firebase Auth para prover request.auth
 * às regras de segurança do Cloud Firestore e sincroniza espelho de autorização.
 */
export const syncFirebaseAuthSession = async (_targetUser: AppUser, _passText?: string): Promise<string | null> => {
  // Autenticação 100% consolidada no Turso (/api/user-access) sem espelho legado no Firebase Auth/Firestore
  return null;
};

export const MASTER_ADMIN_EMAIL = 'developments@capricorniocoffees.com.br';
export const MASTER_ADMIN_USERNAME = 'developments';

interface StoredAccount {
  user: AppUser;
  passwordHash: string; // Senha em texto/hash local para validação direta
}

interface AuthContextType {
  user: AppUser | null;
  isAuthLoading: boolean;
  forcePasswordChange: boolean;
  loginError: string | null;
  handleLogin: (identifier: string, pass: string) => Promise<void>;
  handleRequestAccess: (username: string, pass: string, fullName?: string) => Promise<void>;
  handleAuth: (email: string, pass: string, isRegister: boolean, username?: string) => Promise<void>;
  handlePasswordChange: (newPass: string) => Promise<void>;
  handleLogout: () => void;
  clearLoginError: () => void;
  setForcePasswordChange: (force: boolean) => void;
  toggleAssetFavorite: (assetId: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_STORAGE_KEY = 'talos_auth_user_v2';
const USERS_STORAGE_KEY = 'talos_registered_accounts_v2';

async function hashLocalPassword(plain: string): Promise<string> {
  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const data = new TextEncoder().encode(`caprinexus-local-v1:${plain}`);
      const digest = await window.crypto.subtle.digest('SHA-256', data);
      const hex = Array.from(new Uint8Array(digest))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
      return `sha256:${hex}`;
    }
  } catch (_) {}
  return '';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(true);
  const [forcePasswordChange, setForcePasswordChange] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Inicializa Contas Locais
  const getStoredAccounts = useCallback((): StoredAccount[] => {
    try {
      const raw = localStorage.getItem(USERS_STORAGE_KEY);
      if (raw) {
        const parsed: StoredAccount[] = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) {}
    return [];
  }, []);

  const saveStoredAccounts = useCallback((accounts: StoredAccount[]) => {
    try {
      const sanitized = (accounts || []).map(acc => ({
        ...acc,
        passwordHash: ''
      }));
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(sanitized));
    } catch (_) {}
  }, []);

  // Inicialização de Sessão
  useEffect(() => {
    const initAuth = async () => {
      // Remove qualquer seed legado do Wilianjcr do cache local
      const accounts = getStoredAccounts().filter(
        a =>
          a.user.id !== 'master_wilian_admin' &&
          a.user.username?.toLowerCase() !== 'wilianjcr' &&
          a.user.username?.toLowerCase() !== 'wilian'
      );
      saveStoredAccounts(accounts);

      // 2. Recupera sessão salva
      try {
        const savedSession = localStorage.getItem(AUTH_STORAGE_KEY);
        if (savedSession) {
          const parsedUser = JSON.parse(savedSession) as AppUser;
          if (parsedUser && parsedUser.id) {
            setUser(parsedUser);
            if (parsedUser.forcePasswordChange) {
              setForcePasswordChange(true);
            }

            // Sincronização e revalidação imediata das permissões diretamente do Turso (sem cache)
            fetchUserFromTursoByIdentity(parsedUser.id, parsedUser.username, parsedUser.email, parsedUser.name || parsedUser.displayName)
              .then(tursoUser => {
                if (!tursoUser) return;
                setUser(prev => {
                  if (!prev) return null;
                  const mergedCandidate = { ...prev, ...tursoUser };
                  const isMasterOrAdmin = isMasterAdmin(mergedCandidate) || isAdminOrMaster(mergedCandidate);
                  const masterAccess = isMasterOrAdmin ? effectiveAccess(mergedCandidate) : null;
                  const newAllowed = masterAccess
                    ? masterAccess.allowedModules
                    : getOperationalModules(Array.isArray(tursoUser.allowedModules) ? tursoUser.allowedModules : []);
                  const newCaps = masterAccess
                    ? masterAccess.specialCapabilities
                    : Array.isArray(tursoUser.specialCapabilities)
                    ? tursoUser.specialCapabilities
                    : prev.specialCapabilities || [];
                  const resolvedPerms = convertAllowedModulesToPermissions(newAllowed, newCaps);
                  if (Array.isArray(tursoUser.permissions?.despesas_viagem)) {
                    resolvedPerms.despesas_viagem = Array.from(
                      new Set([...(resolvedPerms.despesas_viagem || []), ...tursoUser.permissions.despesas_viagem])
                    ) as any;
                  }
                  const freshUser: AppUser = {
                    ...prev,
                    ...tursoUser,
                    id: prev.id || tursoUser.id,
                    isMaster: isMasterAdmin(mergedCandidate) || Boolean(tursoUser.isMaster),
                    permissions: resolvedPerms,
                    allowedModules: newAllowed,
                    specialCapabilities: newCaps,
                    rdvAccess: tursoUser.rdvAccess ?? prev.rdvAccess,
                    useCustomPermissions: true,
                    role: (isMasterOrAdmin ? 'admin' : (tursoUser.role as UserRole) || prev.role)
                  };
                  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(freshUser));
                  return freshUser;
                });
              })
              .catch(err => {
                console.warn('[AuthContext] Falha ao re-hidratar permissões do Turso:', err);
              });
          }
        }
      } catch (e) {
        console.warn('Erro ao restaurar sessão:', e);
      }

      // Micro delay para exibir o loading institucional suavemente
      setTimeout(() => {
        setIsAuthLoading(false);
      }, 700);
    };

    initAuth();
  }, [getStoredAccounts, saveStoredAccounts]);

  // Sincroniza alterações do usuário logado em tempo real (ex: permissões, módulos, status) sem logout
  useEffect(() => {
    if (!user || !user.id) return;
    const currentUserId = user.id;

    const applyUserData = (data: any, docId: string) => {
      setUser(prev => {
        if (!prev) return null;
        // Se localmente já foi concluída a troca de senha, não permite que o snapshot remoto reative forcePasswordChange
        const resolvedForceChange = prev.forcePasswordChange === false 
          ? false 
          : (data.forcePasswordChange !== undefined ? Boolean(data.forcePasswordChange) : prev.forcePasswordChange);

        const parseArraySafe = (val: unknown, fallback: string[] = []): string[] => {
          if (Array.isArray(val)) return val.map(x => String(x || '').trim()).filter(Boolean);
          if (typeof val === 'string' && val.trim()) {
            try {
              const p = JSON.parse(val);
              if (Array.isArray(p)) return p.map(x => String(x || '').trim()).filter(Boolean);
            } catch {}
          }
          return fallback;
        };

        const parseRecordSafe = (val: unknown): Record<string, any> | undefined => {
          if (val && typeof val === 'object' && !Array.isArray(val)) return val as Record<string, any>;
          if (typeof val === 'string' && val.trim()) {
            try {
              const p = JSON.parse(val);
              if (p && typeof p === 'object' && !Array.isArray(p)) return p;
            } catch {}
          }
          return undefined;
        };

        const hasExplicitIncomingMods =
          data.allowedModules !== undefined &&
          (Array.isArray(data.allowedModules) ||
            (typeof data.allowedModules === 'string' && data.allowedModules.trim().startsWith('[')));
        const hasExplicitPrevMods = Array.isArray((prev as any).allowedModules);
        const rawMods = hasExplicitIncomingMods ? data.allowedModules : (prev as any).allowedModules;
        const mergedCandidate = { ...prev, ...data };
        const isMasterOrAdmin = isMasterAdmin(mergedCandidate) || isAdminOrMaster(mergedCandidate);
        const masterAccess = isMasterOrAdmin ? effectiveAccess(mergedCandidate) : null;
        const newSpecialCapabilities = masterAccess
          ? masterAccess.specialCapabilities
          : data.specialCapabilities !== undefined
          ? parseArraySafe(data.specialCapabilities, [])
          : ((prev as any).specialCapabilities || []);
        const parsedIncomingPerms = parseRecordSafe(data.permissions);
        const permKeys = parsedIncomingPerms
          ? Object.keys(parsedIncomingPerms).filter(
              k =>
                Array.isArray(parsedIncomingPerms[k]) &&
                parsedIncomingPerms[k].length > 0 &&
                !k.includes(':subtab:') &&
                !k.includes(':__subtabs_configured__')
            )
          : [];
        const newAllowedModules = masterAccess
          ? masterAccess.allowedModules
          : hasExplicitIncomingMods || hasExplicitPrevMods
            ? getOperationalModules(parseArraySafe(rawMods, []))
            : getOperationalModules(Array.from(new Set([...parseArraySafe(rawMods, []), ...permKeys])));
        const resolvedPermissions =
          masterAccess || newAllowedModules.length > 0 || data.allowedModules !== undefined
            ? convertAllowedModulesToPermissions(newAllowedModules, newSpecialCapabilities)
            : (parsedIncomingPerms || prev.permissions);

        const isMismatchedUsername = Boolean(
          data.username &&
          (data.email || prev.email) &&
          !String(data.email || prev.email).toLowerCase().includes(String(data.username).toLowerCase().split('.')[0])
        );
        const safeUsername = isMismatchedUsername ? (prev.username || data.username) : (data.username || prev.username);
        const safeName = data.name || data.nome || data.displayName || prev.name || prev.displayName || safeUsername;
        const safeDisplayName = data.displayName || data.name || data.nome || prev.displayName || prev.name || safeUsername;

        const updated: AppUser = {
          ...prev,
          ...data,
          id: prev.id, // Preserva ID original de sessão
          username: safeUsername,
          name: safeName,
          displayName: safeDisplayName,
          forcePasswordChange: resolvedForceChange,
          role: (data.role as UserRole) || prev.role,
          permissions: resolvedPermissions,
          status: data.status || prev.status,
          useCustomPermissions: data.useCustomPermissions !== undefined ? Boolean(data.useCustomPermissions) : prev.useCustomPermissions,
          cargo: data.cargo !== undefined ? data.cargo : prev.cargo,
          specialty: data.specialty !== undefined ? data.specialty : prev.specialty,
          rdvAccess: data.rdvAccess !== undefined ? data.rdvAccess : prev.rdvAccess,
          allowedModules: newAllowedModules,
          specialCapabilities: newSpecialCapabilities
        };
        try {
          const safeSessionUser = { ...updated } as Record<string, any>;
          delete safeSessionUser.password;
          delete safeSessionUser.passwordHash;
          delete safeSessionUser.password_plain;
          delete safeSessionUser.senha;
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(safeSessionUser));
        } catch (_) {}
        return updated;
      });

      if (data.forcePasswordChange === false) {
        setForcePasswordChange(false);
      }
    };

    const unsubs: (() => void)[] = [];

    // 1. Sincronização inicial e sob demanda diretamente do Turso (/api/user-access, sem cache)
    const refreshCurrentUserFromTurso = () => {
      void fetchUserFromTursoByIdentity(currentUserId, user?.username, user?.email, user?.name || user?.displayName)
        .then(tursoUser => {
          if (tursoUser) {
            applyUserData(tursoUser, tursoUser.id || currentUserId);
          }
        })
        .catch(() => {});
    };

    refreshCurrentUserFromTurso();

    if (typeof window !== 'undefined') {
      const handleManualSyncEvent = () => refreshCurrentUserFromTurso();
      window.addEventListener('capri_manual_sync', handleManualSyncEvent);
      unsubs.push(() => window.removeEventListener('capri_manual_sync', handleManualSyncEvent));
    }

    // 3. Ouvinte global do systemSyncService (detecta atualizações originadas de outros operadores ou abas)
    const unsubSync = systemSyncService.subscribe((msg) => {
      if (msg.type === 'PERMISSIONS' || msg.type === 'CONFIG' || msg.type === 'REVISION') {
        const payload = msg.payload || {};
        const pUserId = payload.userId;
        const pUsername = (payload.username || '').toLowerCase().trim();
        const pEmail = (payload.email || '').toLowerCase().trim();

        const myId = currentUserId;
        const myUsername = (user?.username || '').toLowerCase().trim();
        const myEmail = (user?.email || '').toLowerCase().trim();

        const isMe = !pUserId || 
          pUserId === myId || 
          (pUsername && myUsername && pUsername === myUsername) || 
          (pEmail && myEmail && pEmail === myEmail);

        if (isMe) {
          if (payload.updates) {
            applyUserData(payload.updates, myId);
          } else if (payload.allowedModules) {
            applyUserData(payload, myId);
          }
          refreshCurrentUserFromTurso();
        }
      }
    });
    unsubs.push(unsubSync);

    // 4. Ouvinte de evento local imediato para reatividade instantânea na mesma aba
    const handleLocalPermissionsUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<any>;
      if (customEvent.detail && (customEvent.detail.userId === currentUserId || !customEvent.detail.userId)) {
        const updates = customEvent.detail.updates || customEvent.detail;
        applyUserData(updates, currentUserId);
      }
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('capri_permissions_updated', handleLocalPermissionsUpdated);
      unsubs.push(() => window.removeEventListener('capri_permissions_updated', handleLocalPermissionsUpdated));

      // 5. Ouvinte de storage para sincronização com abas secundárias
      const handleStorageChange = (e: StorageEvent) => {
        if (e.key === AUTH_STORAGE_KEY && e.newValue) {
          try {
            const fresh = JSON.parse(e.newValue);
            if (fresh && fresh.id === currentUserId) {
              setUser(fresh);
            }
          } catch (_) {}
        }
      };
      window.addEventListener('storage', handleStorageChange);
      unsubs.push(() => window.removeEventListener('storage', handleStorageChange));

      // 6. Revalidação ativa ao retomar foco, visibilidade ou rede (exclusivamente via Turso, sem sobrescrever com Firestore legado)
      let lastRevalidateAt = 0;
      const handleRevalidateSession = () => {
        if (!currentUserId) return;
        const now = Date.now();
        if (now - lastRevalidateAt < 4000) return;
        lastRevalidateAt = now;
        refreshCurrentUserFromTurso();
      };

      window.addEventListener('focus', handleRevalidateSession);
      window.addEventListener('online', handleRevalidateSession);
      const handleVisibility = () => {
        if (document.visibilityState === 'visible') {
          handleRevalidateSession();
        }
      };
      document.addEventListener('visibilitychange', handleVisibility);

      unsubs.push(() => {
        window.removeEventListener('focus', handleRevalidateSession);
        window.removeEventListener('online', handleRevalidateSession);
        document.removeEventListener('visibilitychange', handleVisibility);
      });
    }

    return () => {
      unsubs.forEach(u => u());
    };
  }, [user?.id]);

  // Função Principal de Login
  const handleLogin = useCallback(async (identifier: string, pass: string): Promise<void> => {
    setLoginError(null);
    const savedRedirect = sessionStorage.getItem('redirect_after_login') || localStorage.getItem('redirect_after_login');
    try {
      sessionStorage.clear();
      sessionRestoreService.clearUnsavedDraft();
      if (savedRedirect) {
        sessionStorage.setItem('redirect_after_login', savedRedirect);
      }
    } catch (_) {}
    const cleanId = identifier.trim().toLowerCase().replace(/^@+/, '');

    let hadNetworkOrServerFailure = false;
    let serverErrorDetail = '';
    let foundExistingUserInDbOrAuth = false;
    let wrongPasswordDetected = false;

    // 2.5 Verificação prioritária na fonte oficial Turso (/api/user-access)
    try {
      const tursoLoginRes = await fetch('/api/user-access', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'login_verify',
          identifier: cleanId,
          password: pass
        })
      });
      if (tursoLoginRes.ok) {
        const tursoLoginJson = await tursoLoginRes.json().catch(() => null);
        if (!tursoLoginJson || typeof tursoLoginJson !== 'object') {
          hadNetworkOrServerFailure = true;
          serverErrorDetail = 'Resposta inválida da API de autenticação (/api/user-access).';
        }
        if (tursoLoginJson?.code === 'INACTIVE_OR_PENDING') {
          throw new Error('Seu cadastro está inativo ou pendente de liberação pelo administrador.');
        }
        if (tursoLoginJson?.code === 'INVALID_PASSWORD') {
          throw new Error('Usuário ou senha inválidos.');
        }
        if (tursoLoginJson?.success && tursoLoginJson?.user) {
          const rawTursoUser = tursoLoginJson.user as AppUser;
          const isMasterOrAdmin = isMasterAdmin(rawTursoUser) || isAdminOrMaster(rawTursoUser);
          const masterAccess = isMasterOrAdmin ? effectiveAccess(rawTursoUser) : null;
          const cleanMods = masterAccess
            ? masterAccess.allowedModules
            : getOperationalModules(
                Array.isArray(rawTursoUser.allowedModules) ? rawTursoUser.allowedModules : []
              );
          const cleanCaps = masterAccess
            ? masterAccess.specialCapabilities
            : Array.isArray(rawTursoUser.specialCapabilities)
            ? rawTursoUser.specialCapabilities
            : [];
          const tursoUser: AppUser = {
            ...rawTursoUser,
            isMaster: isMasterAdmin(rawTursoUser) || Boolean(rawTursoUser.isMaster),
            role: (isMasterOrAdmin ? 'admin' : rawTursoUser.role) as UserRole,
            username: String(rawTursoUser.username || cleanId).trim().toLowerCase().replace(/^@+/, ''),
            allowedModules: cleanMods,
            specialCapabilities: cleanCaps,
            permissions: convertAllowedModulesToPermissions(cleanMods, cleanCaps),
            useCustomPermissions: true
          };
          const isMustChange =
            pass === '000' ||
            pass === '0000' ||
            pass === '000000' ||
            Boolean(tursoUser.forcePasswordChange);

          setForcePasswordChange(isMustChange);
          setUser(tursoUser);
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(tursoUser));
          if (typeof tursoLoginJson.sessionToken === 'string' && tursoLoginJson.sessionToken) {
            localStorage.setItem('capri_session_token_v1', tursoLoginJson.sessionToken);
          }
          await syncFirebaseAuthSession(tursoUser, pass);

          const hashedPass = await hashLocalPassword(pass);
          const accounts = getStoredAccounts();
          const existingIdx = accounts.findIndex(a =>
            a.user.username?.toLowerCase() === cleanId ||
            a.user.email?.toLowerCase() === cleanId ||
            a.user.id === tursoUser.id
          );
          if (existingIdx !== -1) {
            accounts[existingIdx] = { user: tursoUser, passwordHash: hashedPass };
          } else {
            accounts.push({ user: tursoUser, passwordHash: hashedPass });
          }
          saveStoredAccounts(accounts);
          return;
        }
      } else {
        hadNetworkOrServerFailure = true;
        const errPayload = await tursoLoginRes.json().catch(() => null);
        serverErrorDetail =
          errPayload?.error ||
          `Servidor de autenticação indisponível (HTTP ${tursoLoginRes.status}). Verifique se /api/user-access está ativo.`;
      }
    } catch (err: any) {
      if (
        err?.message === 'Usuário ou senha inválidos.' ||
        err?.message === 'Seu cadastro está inativo ou pendente de liberação pelo administrador.'
      ) {
        throw err;
      }
      hadNetworkOrServerFailure = true;
      const msg = String(err?.message || '');
      if (msg.includes('network') || msg.includes('Failed to fetch') || msg.includes('timeout')) {
        serverErrorDetail = 'Falha de conexão com a API de autenticação (/api/user-access).';
      }
    }

    // 3. Verificação no catálogo de contas locais (contingência offline)
    const accounts = getStoredAccounts();
    const account = accounts.find(a => 
      a.user.username?.toLowerCase() === cleanId || 
      a.user.email?.toLowerCase() === cleanId
    );

    if (account) {
      if (account.user.status === 'pending' || account.user.status === 'AGUARDANDO_LIBERACAO' || account.user.status === 'Pendente') {
        throw new Error('Sua solicitação de acesso está aguardando liberação pelos administradores.');
      }
      if (account.user.status === 'Inativo') {
        throw new Error('Seu acesso está inativo no sistema. Procure o administrador.');
      }

      const hashedInput = await hashLocalPassword(pass);
      const isHashedStored = typeof account.passwordHash === 'string' && account.passwordHash.startsWith('sha256:');
      const isDefaultZeroPass = (p: string) => p === '000' || p === '0000' || p === '000000';
      const isLocalMatch = isHashedStored
        ? Boolean(hashedInput && account.passwordHash === hashedInput)
        : Boolean(
            account.passwordHash &&
              (account.passwordHash === pass ||
                (isDefaultZeroPass(account.passwordHash) && isDefaultZeroPass(pass)))
          );
      if (!isLocalMatch) {
        throw new Error('Usuário ou senha inválidos.');
      }
      if (!isHashedStored && hashedInput) {
        account.passwordHash = hashedInput;
        saveStoredAccounts(accounts);
      }

      const mustChange = pass === '000' || pass === '0000' || pass === '000000' || Boolean(account.user.forcePasswordChange);
      if (mustChange) {
        setForcePasswordChange(true);
      } else {
        setForcePasswordChange(false);
      }

      const updatedUser = { ...account.user, forcePasswordChange: mustChange };
      setUser(updatedUser);
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updatedUser));
      return;
    }

    // 6. Separação rigorosa de erros:
    // A) Falha de conexão, erro de rede ou timeout
    if (hadNetworkOrServerFailure) {
      throw new Error(serverErrorDetail || 'O servidor demorou para responder. Verifique sua conexão e tente novamente.');
    }

    // B) Credencial incorreta (usuário existe ou credencial foi rejeitada por senha)
    if (wrongPasswordDetected || foundExistingUserInDbOrAuth) {
      throw new Error('Usuário ou senha inválidos.');
    }

    // C) Usuário comprovadamente inexistente após resposta do banco sem erro de rede
    throw new Error('Usuário não cadastrado. Entre em contato com o administrador.');
  }, [getStoredAccounts, saveStoredAccounts]);

  // Função de Solicitar Acesso (Cria usuário pendente de aprovação pelos administradores no Turso)
  const handleRequestAccess = useCallback(async (username: string, pass: string, fullName?: string): Promise<void> => {
    setLoginError(null);
    const cleanUser = username.trim().toLowerCase().replace(/^@+/, '').replace(/\s+/g, '.');

    if (cleanUser === 'developments' || cleanUser === MASTER_ADMIN_EMAIL.toLowerCase()) {
      throw new Error('Este nome de usuário é reservado ao Administrador.');
    }

    const candidateEmail = `${cleanUser}@caprinexus.local`;
    const cleanName = fullName?.trim() || cleanUser;

    let apiRes: Response;
    try {
      apiRes = await fetch('/api/user-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request_access',
          username: cleanUser,
          email: candidateEmail,
          fullName: cleanName,
          password: pass
        })
      });
    } catch {
      throw new Error('Não foi possível conectar ao servidor para registrar a solicitação. Tente novamente.');
    }

    const apiData = await apiRes.json().catch(() => ({}));
    if (!apiRes.ok || !apiData?.success || !apiData?.user) {
      throw new Error(apiData?.error || `Falha ao registrar solicitação no servidor (HTTP ${apiRes.status}).`);
    }

    const createdUser: AppUser = apiData.user;
    const accounts = getStoredAccounts().filter(
      a => a.user.username?.toLowerCase() !== cleanUser && a.user.id !== createdUser.id
    );
    const hashedPass = await hashLocalPassword(pass);
    accounts.push({
      user: createdUser,
      passwordHash: hashedPass
    });
    saveStoredAccounts(accounts);

    // Notifica administradores em tempo real via canal de sincronização
    systemSyncService.publishSystemUpdate('CONFIG', 'users', { userId: createdUser.id }).catch(() => {});
  }, [getStoredAccounts, saveStoredAccounts]);

  // Logout Oficial Seguro
  const handleLogout = useCallback(() => {
    // 1. Se houver operações de gravação ativas no servidor, alerta o operador
    if (systemSyncService.hasInFlightOperations()) {
      const proceed = window.confirm(
        'Existem operações de gravação sendo processadas no servidor no momento. Deseja sair agora mesmo?'
      );
      if (!proceed) return;
    }

    // 1.5 Registra evento de logout antes da limpeza da sessão
    try {
      if (user) {
        void logSystemEvent({
          action: 'logout',
          category: 'AUTH',
          userId: user.id,
          username: user.email || user.username,
          userName: user.name || user.displayName,
          level: user.role,
          details: {
            username: user.username,
            email: user.email,
            role: user.role
          },
          userSnapshot: user
        });
      }
    } catch (_) {}

    // 2. Limpeza profunda de tokens de sessão, rascunhos voláteis e caches operacionais entre usuários
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem('capri_session_token_v1');
      sessionRestoreService.clearUnsavedDraft();
      sessionStorage.clear();
      systemSyncService.invalidateAppCaches('logout');
    } catch (_) {}

    // 3. Reset do estado em memória
    setUser(null);
    setForcePasswordChange(false);
    setLoginError(null);

    // 4. Notifica subsistemas sobre o logout
    try {
      window.dispatchEvent(new CustomEvent('capri_nexus_logout'));
    } catch (_) {}

    // 5. Redireciona para tela inicial de boas-vindas
    window.location.hash = '#/welcome';
  }, []);

  // Compatibilidade com handleAuth legado
  const handleAuth = useCallback(async (email: string, pass: string, isRegister: boolean, username?: string) => {
    if (isRegister) {
      await handleRequestAccess(username || email.split('@')[0], pass);
    } else {
      await handleLogin(email, pass);
    }
  }, [handleLogin, handleRequestAccess]);

  const handlePasswordChange = useCallback(async (newPass: string) => {
    if (!user) return;

    // 1. Grava nova senha e limpa force_password_change = 0 atomicamente no Turso (/api/user-access)
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    try {
      const sessionToken = localStorage.getItem('capri_session_token_v1');
      if (sessionToken) {
        headers['Authorization'] = `Bearer ${sessionToken}`;
      }
      headers['X-Capri-User'] = encodeURIComponent(JSON.stringify({
        id: user.id || '',
        username: user.username || '',
        email: user.email || '',
        role: user.role || ''
      }));
    } catch (_) {}

    const apiRes = await fetch('/api/user-access', {
      method: 'POST',
      cache: 'no-store',
      headers,
      body: JSON.stringify({
        action: 'change_own_password',
        newPassword: newPass
      })
    });
    const apiJson = await apiRes.json().catch(() => ({}));
    if (!apiRes.ok || !apiJson?.success) {
      throw new Error(apiJson?.error || `Falha ao atualizar senha no servidor (HTTP ${apiRes.status}).`);
    }

    const hashedNewPass = await hashLocalPassword(newPass);
    const accounts = getStoredAccounts();
    const acc = accounts.find(a => a.user.id === user.id || a.user.username?.toLowerCase() === (user.username || '').toLowerCase());
    if (acc) {
      acc.passwordHash = hashedNewPass;
      acc.user.forcePasswordChange = false;
      saveStoredAccounts(accounts);
    } else {
      accounts.push({
        user: { ...user, forcePasswordChange: false },
        passwordHash: hashedNewPass
      });
      saveStoredAccounts(accounts);
    }

    // 2. Atualização imediata no estado local e sessão salva para romper qualquer loop na interface
    const updatedUser: AppUser = {
      ...user,
      ...(apiJson.user || {}),
      id: user.id,
      forcePasswordChange: false
    };
    setUser(updatedUser);
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updatedUser));
    setForcePasswordChange(false);
  }, [user, getStoredAccounts, saveStoredAccounts]);

  const clearLoginError = () => setLoginError(null);

  const toggleAssetFavorite = useCallback(async (assetId: string) => {
    if (!user) return;
    const isAdding = !(user.favoriteAssets || []).includes(assetId);
    
    const updatedFavorites = isAdding 
      ? [...(user.favoriteAssets || []), assetId]
      : (user.favoriteAssets || []).filter(id => id !== assetId);
    
    const updatedUser = { ...user, favoriteAssets: updatedFavorites };
    setUser(updatedUser);
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updatedUser));
  }, [user]);

  const value: AuthContextType = {
    user,
    isAuthLoading,
    forcePasswordChange,
    loginError,
    handleLogin,
    handleRequestAccess,
    handleAuth,
    handlePasswordChange,
    handleLogout,
    clearLoginError,
    setForcePasswordChange,
    toggleAssetFavorite,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
