import { CompanyPolicy, Expense, MileageRecord, RDVReport, RDVParticipant, RDVStatus } from '../types/rdv';
import { DEFAULT_POLICY, SAMPLE_EXPENSES, SAMPLE_MILEAGE, SAMPLE_RDVS } from './sampleData';
import { db } from '../../../services/firebaseConfig';
import {
  saveReceiptImageToVault,
  getReceiptImageFromVault,
  deleteReceiptImageFromVault,
  createLightweightThumbnail
} from './receiptVaultService';

const STORAGE_KEYS = {
  RDVS: 'rdv_reports_v1',
  EXPENSES: 'rdv_expenses_v1',
  MILEAGE: 'rdv_mileage_v1',
  POLICY: 'rdv_policy_v1',
  ACTIVE_USER: 'rdv_active_user_v1',
  USERS: 'rdv_registered_users_v1',
  SESSION: 'rdv_auth_session_v1',
  ADMIN_AUDIT: 'rdv_admin_audit_logs_v1'
};

export type UserRole = 'Viajante' | 'Financeiro' | 'Administrador' | 'Colaborador' | 'Auditor Financeiro' | 'Gestor Aprovador';
export type UserStatus = 'Ativo' | 'Inativo';
export type RdvTab =
  | 'dashboard'
  | 'rdvs'
  | 'expenses'
  | 'approvals'
  | 'conferencia'
  | 'reembolsos'
  | 'cartoes'
  | 'aprovacoes'
  | 'completed'
  | 'admin'
  | 'cadastros'
  | 'acessos'
  | 'settings';
export type RdvProfile = 'Administrador' | 'Financeiro' | 'Viajante';

export interface ActiveUser {
  id?: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  status?: UserStatus;
  createdAt?: string;
  rdvAccess?: {
    viajante?: boolean;
    financeiro?: boolean;
  };
}

export interface AdminAuditLog {
  id: string;
  timestamp: string;
  adminName: string;
  adminEmail: string;
  action: string;
  targetUserEmail: string;
  details: string;
}

export interface AuthSession {
  token: string;
  userEmail: string;
  loginAt: number;
  expiresAt: number;
  rememberMe: boolean;
}

export const REGISTERED_USERS: ActiveUser[] = [];

export const DEFAULT_USER: ActiveUser = {
  id: 'usr-colaborador',
  name: 'Colaborador',
  email: 'colaborador@caprinexus.com.br',
  role: 'Viajante',
  department: 'Operações e Logística',
  status: 'Ativo'
};

export const StorageService = {
  getRDVs(): RDVReport[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.RDVS);
      if (!data) {
        this.saveRDVs(SAMPLE_RDVS);
        return SAMPLE_RDVS;
      }
      return JSON.parse(data);
    } catch (e) {
      console.error('Error loading RDVs:', e);
      return SAMPLE_RDVS;
    }
  },

  getRDVById(id: string): RDVReport | undefined {
    return this.getRDVs().find(r => r.id === id);
  },

  saveRDVs(rdvs: RDVReport[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.RDVS, JSON.stringify(rdvs));
    } catch (e) {
      console.error('Error saving RDVs:', e);
    }
    // Sincronização assíncrona oficial no Cloud Firestore
    if (db && typeof db.collection === 'function') {
      try {
        rdvs.forEach(rdv => {
          if (rdv && rdv.id) {
            db.collection('despesas_viagem_rdvs').doc(rdv.id).set(rdv, { merge: true }).catch(() => {});
          }
        });
      } catch (_) {}
    }
  },

  getExpenses(): Expense[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.EXPENSES);
      if (!data) {
        this.saveExpenses(SAMPLE_EXPENSES);
        return SAMPLE_EXPENSES;
      }
      return JSON.parse(data);
    } catch (e) {
      console.error('Error loading expenses:', e);
      return SAMPLE_EXPENSES;
    }
  },

  saveExpenses(expenses: Expense[]): void {
    try {
      // 1. Persiste comprovantes em alta resolução no IndexedDB para não estourar a cota de 5MB do localStorage
      const leanExpenses = expenses.map(exp => {
        const fullImg = exp.receiptImageUrl;
        if (fullImg && fullImg.length > 25000 && !fullImg.startsWith('http')) {
          // Salva no cofre assíncrono do IndexedDB
          saveReceiptImageToVault(exp.id, fullImg).catch(() => {});
          
          // Se não houver miniatura leve, gera em background
          if (!exp.receiptThumbnail || exp.receiptThumbnail.length > 35000) {
            createLightweightThumbnail(fullImg, 240, 0.65).then(thumb => {
              exp.receiptThumbnail = thumb;
            }).catch(() => {});
          }

          // No localStorage, armazena apenas a miniatura compacta (10-15KB)
          return {
            ...exp,
            receiptImageUrl: exp.receiptThumbnail || fullImg.slice(0, 1000)
          };
        }
        return exp;
      });

      localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(leanExpenses));

      // Sincronização assíncrona oficial no Cloud Firestore
      if (db && typeof db.collection === 'function') {
        try {
          leanExpenses.forEach(exp => {
            if (exp && exp.id) {
              db.collection('despesas_viagem_expenses').doc(exp.id).set(exp, { merge: true }).catch(() => {});
            }
          });
        } catch (_) {}
      }
    } catch (e) {
      console.error('Error saving expenses:', e);
      try {
        // Fallback emergencial: remove imagens pesadas do payload do localStorage
        const minimalExpenses = expenses.map(exp => ({
          ...exp,
          receiptImageUrl: undefined,
          receiptThumbnail: undefined
        }));
        localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(minimalExpenses));
      } catch (_) {}
    }
  },

  async getExpenseFullDocument(expense: Expense): Promise<string | undefined> {
    if (!expense) return undefined;
    // Se a imagem em memória for completa (> 25KB ou URL HTTP), usa diretamente
    if (expense.receiptImageUrl && (expense.receiptImageUrl.length > 25000 || expense.receiptImageUrl.startsWith('http'))) {
      return expense.receiptImageUrl;
    }
    // Caso contrário, recupera do cofre persistente do IndexedDB
    const fromVault = await getReceiptImageFromVault(expense.id);
    if (fromVault) return fromVault;
    return expense.receiptImageUrl || expense.receiptThumbnail;
  },

  getMileage(): MileageRecord[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.MILEAGE);
      if (!data) {
        this.saveMileage(SAMPLE_MILEAGE);
        return SAMPLE_MILEAGE;
      }
      return JSON.parse(data);
    } catch (e) {
      console.error('Error loading mileage:', e);
      return SAMPLE_MILEAGE;
    }
  },

  saveMileage(records: MileageRecord[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.MILEAGE, JSON.stringify(records));
      if (db && typeof db.collection === 'function') {
        records.forEach(m => {
          if (m && m.id) {
            db.collection('despesas_viagem_mileage').doc(m.id).set(m, { merge: true }).catch(() => {});
          }
        });
      }
    } catch (e) {
      console.error('Error saving mileage:', e);
    }
  },

  /**
   * Sincronização bidirecional em tempo real com o Cloud Firestore:
   * 1. Baixa relatórios e despesas da nuvem;
   * 2. Identifica lançamentos locais do navegador que ainda não estão na nuvem e sobe automaticamente;
   * 3. Atualiza o cache local sem perda de dados.
   */
  async syncWithCloud(): Promise<{ rdvs: RDVReport[]; expenses: Expense[]; mileage: MileageRecord[] }> {
    try {
      if (!db || typeof db.collection !== 'function') {
        return { rdvs: this.getRDVs(), expenses: this.getExpenses(), mileage: this.getMileage() };
      }

      // 1. Busca dados da nuvem
      const [rdvSnap, expSnap, milSnap] = await Promise.all([
        db.collection('despesas_viagem_rdvs').get().catch(() => null),
        db.collection('despesas_viagem_expenses').get().catch(() => null),
        db.collection('despesas_viagem_mileage').get().catch(() => null)
      ]);

      const cloudRdvs: RDVReport[] = [];
      const cloudExpenses: Expense[] = [];
      const cloudMileage: MileageRecord[] = [];

      if (rdvSnap && !rdvSnap.empty) {
        rdvSnap.forEach(d => {
          const item = d.data() as RDVReport;
          if (item && item.id) cloudRdvs.push({ ...item, id: d.id });
        });
      }

      if (expSnap && !expSnap.empty) {
        expSnap.forEach(d => {
          const item = d.data() as Expense;
          if (item && item.id) cloudExpenses.push({ ...item, id: d.id });
        });
      }

      if (milSnap && !milSnap.empty) {
        milSnap.forEach(d => {
          const item = d.data() as MileageRecord;
          if (item && item.id) cloudMileage.push({ ...item, id: d.id });
        });
      }

      // 2. Compara com locais e sobe pendências para a nuvem
      const localRdvs = this.getRDVs();
      const localExpenses = this.getExpenses();
      const localMileage = this.getMileage();

      const cloudRdvIds = new Set(cloudRdvs.map(r => r.id));
      const pendingUploadRdvs = localRdvs.filter(r => r && r.id && !cloudRdvIds.has(r.id) && !r.id.startsWith('rdv-mock-'));

      for (const rdv of pendingUploadRdvs) {
        await db.collection('despesas_viagem_rdvs').doc(rdv.id).set(rdv, { merge: true }).catch(() => {});
        cloudRdvs.push(rdv);
      }

      const cloudExpIds = new Set(cloudExpenses.map(e => e.id));
      const pendingUploadExp = localExpenses.filter(e => e && e.id && !cloudExpIds.has(e.id) && !e.id.startsWith('exp-mock-'));

      for (const exp of pendingUploadExp) {
        await db.collection('despesas_viagem_expenses').doc(exp.id).set(exp, { merge: true }).catch(() => {});
        cloudExpenses.push(exp);
      }

      const cloudMilIds = new Set(cloudMileage.map(m => m.id));
      const pendingUploadMil = localMileage.filter(m => m && m.id && !cloudMilIds.has(m.id) && !m.id.startsWith('mil-mock-'));

      for (const mil of pendingUploadMil) {
        await db.collection('despesas_viagem_mileage').doc(mil.id).set(mil, { merge: true }).catch(() => {});
        cloudMileage.push(mil);
      }

      // 3. Atualiza cache local se a nuvem tiver dados reais
      if (cloudRdvs.length > 0) {
        localStorage.setItem(STORAGE_KEYS.RDVS, JSON.stringify(cloudRdvs));
      }
      if (cloudExpenses.length > 0) {
        localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(cloudExpenses));
      }
      if (cloudMileage.length > 0) {
        localStorage.setItem(STORAGE_KEYS.MILEAGE, JSON.stringify(cloudMileage));
      }

      return {
        rdvs: cloudRdvs.length > 0 ? cloudRdvs : localRdvs,
        expenses: cloudExpenses.length > 0 ? cloudExpenses : localExpenses,
        mileage: cloudMileage.length > 0 ? cloudMileage : localMileage
      };
    } catch (err) {
      console.warn('[StorageService] Falha na sincronização com Cloud Firestore:', err);
      return { rdvs: this.getRDVs(), expenses: this.getExpenses(), mileage: this.getMileage() };
    }
  },

  getPolicy(): CompanyPolicy {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.POLICY);
      if (!data) {
        this.savePolicy(DEFAULT_POLICY);
        return DEFAULT_POLICY;
      }
      return JSON.parse(data);
    } catch (e) {
      return DEFAULT_POLICY;
    }
  },

  savePolicy(policy: CompanyPolicy): void {
    try {
      localStorage.setItem(STORAGE_KEYS.POLICY, JSON.stringify(policy));
    } catch (e) {
      console.error('Error saving policy:', e);
    }
  },

  // --- Users Registry (Source of Truth for User Profiles) ---
  getUsers(): ActiveUser[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.USERS);
      if (!data) {
        return [];
      }
      const users: ActiveUser[] = JSON.parse(data);
      if (!Array.isArray(users) || users.length === 0) {
        return [];
      }
      // Filtra e descarta quaisquer perfis fictícios de teste legados
      const cleanUsers = users.filter(u => 
        u && 
        u.email && 
        !u.email.endsWith('@empresa.com.br') && 
        !['usr-admin', 'usr-renato', 'usr-fernanda', 'usr-pedro', 'usr-mariana', 'usr-rodrigo'].includes(u.id || '')
      );
      // Normaliza papéis legados para os novos perfis oficiais ('Viajante', 'Financeiro', 'Administrador')
      let changed = cleanUsers.length !== users.length;
      const normalized = cleanUsers.map(u => {
        let role = u.role;
        if (role === 'Colaborador') {
          role = 'Viajante';
          changed = true;
        } else if (role === 'Auditor Financeiro' || role === 'Gestor Aprovador') {
          role = 'Financeiro';
          changed = true;
        }
        const department = (u.department || 'Geral').replace('&', 'e');
        if (department !== u.department) changed = true;
        return {
          ...u,
          role,
          department
        };
      });
      // Deduplicação estrita de perfis no RDV para impedir listagem repetida
      const deduplicated: ActiveUser[] = [];
      const seenEmails = new Set<string>();
      for (const u of normalized) {
        const e = (u.email || '').toLowerCase().trim();
        if (e && seenEmails.has(e)) continue;
        if (e) seenEmails.add(e);
        deduplicated.push(u);
      }
      if (deduplicated.length !== normalized.length) {
        changed = true;
      }
      if (changed) {
        try {
          localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(deduplicated));
        } catch {}
      }
      return deduplicated;
    } catch (e) {
      console.error('Error loading users:', e);
      return [];
    }
  },

  getUserByEmail(email: string): ActiveUser | null {
    if (!email) return null;
    const cleanEmail = email.trim().toLowerCase();
    const users = this.getUsers();
    return users.find(u => u.email.trim().toLowerCase() === cleanEmail) || null;
  },

  saveUsers(users: ActiveUser[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
    } catch (e) {
      console.error('Error saving users:', e);
    }
  },

  updateUserRdvAccess(userIdentifier: string, rdvAccess?: { viajante?: boolean; financeiro?: boolean }): void {
    if (!userIdentifier || !rdvAccess) return;
    const cleanId = userIdentifier.trim().toLowerCase();
    const users = this.getUsers();
    let found = false;
    const updated = users.map(u => {
      const match = u.id === userIdentifier || 
                    u.email.toLowerCase() === cleanId || 
                    u.name.toLowerCase() === cleanId;
      if (!match) return u;
      found = true;
      let newRole: UserRole = u.role;
      if (rdvAccess.financeiro && !rdvAccess.viajante) {
        newRole = 'Financeiro';
      } else if (rdvAccess.viajante && !rdvAccess.financeiro) {
        newRole = 'Viajante';
      }
      return {
        ...u,
        role: newRole,
        rdvAccess
      };
    });

    if (!found) {
      const formattedName = cleanId.split('@')[0].replace(/[._]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
      const newRole: UserRole = rdvAccess.financeiro && !rdvAccess.viajante ? 'Financeiro' : 'Viajante';
      updated.push({
        id: `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: formattedName,
        email: cleanId.includes('@') ? cleanId : `${cleanId}@caprinexus.local`,
        role: newRole,
        department: rdvAccess.financeiro ? 'Controladoria e Finanças' : 'Operações Técnicas',
        status: 'Ativo',
        createdAt: new Date().toISOString(),
        rdvAccess
      });
    }

    this.saveUsers(updated);

    const active = this.getActiveUser();
    if (active && (active.id === userIdentifier || active.email.toLowerCase() === cleanId || active.name.toLowerCase() === cleanId)) {
      this.saveActiveUser({
        ...active,
        role: rdvAccess.financeiro && !rdvAccess.viajante ? 'Financeiro' : 'Viajante',
        rdvAccess
      });
    }
  },

  /**
   * Sincroniza atômica e permanentemente o papel do usuário no backend central:
   * 1. Coleção `users` do Cloud Firestore
   * 2. Armazenamento central de contas (`talos_registered_accounts_v2`)
   * 3. Sessão atual se for o usuário conectado (`talos_auth_user_v2`)
   * 4. Disparo de eventos de atualização de permissões em tempo real
   */
  async syncUserToBackend(updatedUser: ActiveUser): Promise<{ success: boolean; error?: string }> {
    try {
      const cleanEmail = (updatedUser.email || '').toLowerCase().trim();
      const targetRole = updatedUser.role;

      const isAdmin = targetRole === 'Administrador';
      const isFinance = targetRole === 'Financeiro';
      const isTraveler = targetRole === 'Viajante';

      const rdvAccess = {
        viajante: isTraveler || isAdmin,
        financeiro: isFinance || isAdmin
      };

      const capriRole = isAdmin ? 'admin' : isFinance ? 'control' : 'requester';

      // 1. Atualização no Cloud Firestore
      try {
        if (typeof window !== 'undefined') {
          let targetDocId = updatedUser.id && !updatedUser.id.startsWith('usr-capri') ? updatedUser.id : null;
          if (!targetDocId) {
            const querySnap = await db.collection('users').where('email', '==', cleanEmail).limit(1).get();
            if (!querySnap.empty) {
              targetDocId = querySnap.docs[0].id;
            }
          }

          if (targetDocId) {
            const docRef = db.collection('users').doc(targetDocId);
            const snap = await docRef.get();
            const currentData = snap.exists ? (snap.data() || {}) : {};

            const existingCaps: string[] = Array.isArray(currentData.specialCapabilities) ? [...currentData.specialCapabilities] : [];
            let newCaps = existingCaps.filter(c => c !== 'despesas_aprovar' && c !== 'rdv_validar_pagamento');
            if (isFinance || isAdmin) {
              newCaps.push('despesas_aprovar', 'rdv_validar_pagamento');
            }

            const existingModules: string[] = Array.isArray(currentData.allowedModules) ? [...currentData.allowedModules] : [];
            if (!existingModules.includes('despesas_viagem')) existingModules.push('despesas_viagem');
            if (!existingModules.includes('rdv')) existingModules.push('rdv');

            const payload: any = {
              role: isAdmin ? 'admin' : currentData.role === 'admin' ? capriRole : (currentData.role || capriRole),
              rdvAccess,
              specialCapabilities: Array.from(new Set(newCaps)),
              allowedModules: Array.from(new Set(existingModules)),
              useCustomPermissions: true,
              updatedAt: new Date().toISOString()
            };

            await docRef.set(payload, { merge: true });

            try {
              const mirrors = await db.collection('users').where('sourceDocId', '==', targetDocId).get();
              if (!mirrors.empty) {
                const b = db.batch();
                mirrors.forEach(m => b.set(m.ref, payload, { merge: true }));
                await b.commit();
              }
            } catch (_) {}
          }
        }
      } catch (err: any) {
        console.warn('[StorageService] Falha ao sincronizar Firestore users:', err?.message || err);
      }

      // 2. Atualização em talos_registered_accounts_v2
      try {
        if (typeof localStorage !== 'undefined') {
          const raw = localStorage.getItem('talos_registered_accounts_v2');
          if (raw) {
            const accounts = JSON.parse(raw);
            if (Array.isArray(accounts)) {
              let updatedAny = false;
              accounts.forEach((acc: any) => {
                if (
                  (acc.user?.email && acc.user.email.toLowerCase().trim() === cleanEmail) ||
                  (acc.user?.id && acc.user.id === updatedUser.id)
                ) {
                  acc.user.rdvAccess = rdvAccess;
                  if (isAdmin) {
                    acc.user.role = 'admin';
                  } else if (isFinance && acc.user.role !== 'admin') {
                    acc.user.role = 'control';
                  }
                  const caps: string[] = Array.isArray(acc.user.specialCapabilities) ? acc.user.specialCapabilities : [];
                  let filteredCaps = caps.filter((c: string) => c !== 'despesas_aprovar' && c !== 'rdv_validar_pagamento');
                  if (isFinance || isAdmin) {
                    filteredCaps.push('despesas_aprovar', 'rdv_validar_pagamento');
                  }
                  acc.user.specialCapabilities = Array.from(new Set(filteredCaps));
                  acc.user.useCustomPermissions = true;
                  updatedAny = true;
                }
              });
              if (updatedAny) {
                localStorage.setItem('talos_registered_accounts_v2', JSON.stringify(accounts));
              }
            }
          }
        }
      } catch (_) {}

      // 3. Atualização imediata da sessão atual se for o próprio usuário
      try {
        if (typeof localStorage !== 'undefined') {
          const rawAuth = localStorage.getItem('talos_auth_user_v2');
          if (rawAuth) {
            const authUser = JSON.parse(rawAuth);
            if (
              (authUser.email && authUser.email.toLowerCase().trim() === cleanEmail) ||
              (authUser.id && authUser.id === updatedUser.id)
            ) {
              authUser.rdvAccess = rdvAccess;
              if (isAdmin) authUser.role = 'admin';
              else if (isFinance && authUser.role !== 'admin') authUser.role = 'control';
              const caps: string[] = Array.isArray(authUser.specialCapabilities) ? authUser.specialCapabilities : [];
              let filteredCaps = caps.filter((c: string) => c !== 'despesas_aprovar' && c !== 'rdv_validar_pagamento');
              if (isFinance || isAdmin) {
                filteredCaps.push('despesas_aprovar', 'rdv_validar_pagamento');
              }
              authUser.specialCapabilities = Array.from(new Set(filteredCaps));
              authUser.useCustomPermissions = true;
              localStorage.setItem('talos_auth_user_v2', JSON.stringify(authUser));

              this.saveActiveUser({
                ...updatedUser,
                role: targetRole,
                rdvAccess
              });
            }
          }
        }
      } catch (_) {}

      // 4. Disparo de eventos globais
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('capri_permissions_updated', {
          detail: { email: cleanEmail, role: targetRole, rdvAccess }
        }));
      }

      return { success: true };
    } catch (e: any) {
      console.error('[StorageService] Erro ao sincronizar usuário no backend:', e);
      return { success: false, error: e?.message || 'Erro ao sincronizar com o banco de dados.' };
    }
  },

  registerUser(user: ActiveUser, adminUser?: ActiveUser): ActiveUser {
    const users = this.getUsers();
    const existing = users.find(u => u.email.trim().toLowerCase() === user.email.trim().toLowerCase());
    if (existing) {
      return existing;
    }
    const isAdm = user.role === 'Administrador';
    const isFin = user.role === 'Financeiro';
    const isTrav = user.role === 'Viajante';
    const rdvAccess = {
      viajante: isTrav || isAdm,
      financeiro: isFin || isAdm
    };
    const newUser: ActiveUser = {
      ...user,
      id: user.id || `usr-${Date.now()}`,
      status: user.status || 'Ativo',
      createdAt: user.createdAt || new Date().toISOString(),
      rdvAccess
    };
    const updated = [...users, newUser];
    this.saveUsers(updated);
    this.syncUserToBackend(newUser).catch(() => {});

    if (adminUser) {
      this.addAdminAuditLog({
        adminName: adminUser.name,
        adminEmail: adminUser.email,
        action: 'Cadastro de Novo Usuário',
        targetUserEmail: newUser.email,
        details: `Criada conta para ${newUser.name} com perfil ${newUser.role} no departamento ${newUser.department}.`
      });
    }
    return newUser;
  },

  updateUser(updatedUser: ActiveUser, adminUser?: ActiveUser): boolean {
    const users = this.getUsers();
    const idx = users.findIndex(u => (updatedUser.id && u.id === updatedUser.id) || u.email.toLowerCase() === updatedUser.email.toLowerCase());

    const isAdm = updatedUser.role === 'Administrador';
    const isFin = updatedUser.role === 'Financeiro';
    const isTrav = updatedUser.role === 'Viajante';
    const rdvAccess = {
      viajante: isTrav || isAdm,
      financeiro: isFin || isAdm
    };

    const enrichedUser: ActiveUser = {
      ...updatedUser,
      rdvAccess
    };

    if (idx === -1) {
      users.push(enrichedUser);
    } else {
      const previous = users[idx];
      users[idx] = { ...previous, ...enrichedUser };
    }
    this.saveUsers(users);
    this.syncUserToBackend(enrichedUser).catch(() => {});

    if (adminUser) {
      this.addAdminAuditLog({
        adminName: adminUser.name,
        adminEmail: adminUser.email,
        action: 'Alteração Cadastral / Perfil',
        targetUserEmail: updatedUser.email,
        details: `Alterado perfil/dados de ${updatedUser.name}: cargo -> ${updatedUser.role}, status ${updatedUser.status || 'Ativo'}`
      });
    }
    return true;
  },

  toggleUserStatus(userId: string, adminUser?: ActiveUser): boolean {
    const users = this.getUsers();
    const user = users.find(u => u.id === userId);
    if (!user) return false;

    const newStatus: UserStatus = user.status === 'Inativo' ? 'Ativo' : 'Inativo';
    user.status = newStatus;
    this.saveUsers(users);

    if (adminUser) {
      this.addAdminAuditLog({
        adminName: adminUser.name,
        adminEmail: adminUser.email,
        action: newStatus === 'Ativo' ? 'Reativação de Conta' : 'Desativação de Conta',
        targetUserEmail: user.email,
        details: `Conta ${newStatus === 'Ativo' ? 'reativada' : 'bloqueada/desativada'} pelo administrador.`
      });
    }
    return true;
  },

  addUser(user: ActiveUser, adminUser?: ActiveUser): ActiveUser {
    return this.registerUser(user, adminUser);
  },

  setUserStatus(userId: string, status: UserStatus, adminUser?: ActiveUser): boolean {
    const users = this.getUsers();
    const user = users.find(u => (u.id && u.id === userId) || u.email.toLowerCase() === userId.toLowerCase());
    if (!user) return false;

    user.status = status;
    this.saveUsers(users);

    if (adminUser) {
      this.addAdminAuditLog({
        adminName: adminUser.name,
        adminEmail: adminUser.email,
        action: status === 'Ativo' ? 'Reativação de Conta' : 'Desativação de Conta',
        targetUserEmail: user.email,
        details: `Conta ${status === 'Ativo' ? 'reativada' : 'bloqueada/desativada'} pelo administrador.`
      });
    }
    return true;
  },

  getAdminAuditLogs(): AdminAuditLog[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ADMIN_AUDIT);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  },

  addAdminAuditLog(log: Omit<AdminAuditLog, 'id' | 'timestamp'>): void {
    try {
      const logs = this.getAdminAuditLogs();
      const newLog: AdminAuditLog = {
        ...log,
        id: `aud-${Date.now()}`,
        timestamp: new Date().toISOString()
      };
      localStorage.setItem(STORAGE_KEYS.ADMIN_AUDIT, JSON.stringify([newLog, ...logs].slice(0, 100)));
    } catch (e) {
      console.error('Error saving admin audit log:', e);
    }
  },

  // --- Session Management & Persistence ---
  getActiveSession(): AuthSession | null {
    try {
      // Check sessionStorage first, then localStorage
      let sessionData = sessionStorage.getItem(STORAGE_KEYS.SESSION);
      if (!sessionData) {
        sessionData = localStorage.getItem(STORAGE_KEYS.SESSION);
      }
      if (!sessionData) return null;

      const session: AuthSession = JSON.parse(sessionData);
      if (!session.token || !session.userEmail) {
        this.destroySession();
        return null;
      }

      // Check session expiration
      if (Date.now() > session.expiresAt) {
        console.warn('Sessão expirada. Redirecionando para login.');
        this.destroySession();
        return null;
      }

      return session;
    } catch (e) {
      console.error('Error checking active session:', e);
      return null;
    }
  },

  getCurrentUser(): ActiveUser | null {
    const session = this.getActiveSession();
    if (!session) return null;
    const user = this.getUserByEmail(session.userEmail);
    if (!user) {
      this.destroySession();
      return null;
    }
    return user;
  },

  createSession(email: string, rememberMe = true): { session: AuthSession; user: ActiveUser } | null {
    const cleanEmail = email.trim().toLowerCase();
    let user = this.getUserByEmail(cleanEmail);

    if (user && user.status === 'Inativo') {
      console.warn('Conta inativa. Acesso bloqueado pelo Administrador.');
      return null;
    }

    if (!user) {
      // If user is not yet registered, register with default role Viajante
      const isFinance = cleanEmail.includes('finance') || cleanEmail.includes('auditor') || cleanEmail.includes('gestor') || cleanEmail.includes('controladoria');
      const formattedName = cleanEmail
        .split('@')[0]
        .replace(/[._]/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase());

      user = this.registerUser({
        name: formattedName,
        email: cleanEmail,
        role: isFinance ? 'Financeiro' : 'Viajante',
        department: isFinance ? 'Controladoria e Finanças' : 'Operações Técnicas'
      });
    }

    const duration = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 8 * 60 * 60 * 1000; // 30 days or 8 hours
    const now = Date.now();
    const token = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `tok-${now}-${Math.random().toString(36).substring(2, 9)}`;

    const session: AuthSession = {
      token,
      userEmail: user.email,
      loginAt: now,
      expiresAt: now + duration,
      rememberMe
    };

    try {
      const sessionStr = JSON.stringify(session);
      if (rememberMe) {
        localStorage.setItem(STORAGE_KEYS.SESSION, sessionStr);
      } else {
        sessionStorage.setItem(STORAGE_KEYS.SESSION, sessionStr);
        // Also keep in localStorage to survive accidental page reloads
        localStorage.setItem(STORAGE_KEYS.SESSION, sessionStr);
      }
      localStorage.setItem(STORAGE_KEYS.ACTIVE_USER, JSON.stringify(user));
    } catch (e) {
      console.error('Error storing session:', e);
    }

    return { session, user };
  },

  destroySession(): void {
    try {
      sessionStorage.removeItem(STORAGE_KEYS.SESSION);
      localStorage.removeItem(STORAGE_KEYS.SESSION);
      localStorage.removeItem(STORAGE_KEYS.ACTIVE_USER);
      localStorage.setItem('caprigo_auth_status', 'false');
    } catch (e) {
      console.error('Error destroying session:', e);
    }
  },

  // Backward compatibility helper
  getActiveUser(): ActiveUser {
    const current = this.getCurrentUser();
    if (current && !current.email?.endsWith('@empresa.com.br')) return current;
    try {
      const data = localStorage.getItem(STORAGE_KEYS.ACTIVE_USER);
      if (data) {
        const parsed: ActiveUser = JSON.parse(data);
        if (parsed && parsed.email && !parsed.email.endsWith('@empresa.com.br') && !['usr-admin', 'usr-renato', 'usr-fernanda', 'usr-pedro', 'usr-mariana', 'usr-rodrigo'].includes(parsed.id || '')) {
          return parsed;
        }
        localStorage.removeItem(STORAGE_KEYS.ACTIVE_USER);
      }
      return DEFAULT_USER;
    } catch {
      return DEFAULT_USER;
    }
  },

  saveActiveUser(user: ActiveUser): void {
    try {
      localStorage.setItem(STORAGE_KEYS.ACTIVE_USER, JSON.stringify(user));
    } catch (e) {
      console.error('Error saving active user:', e);
    }
  },

  // --- Security & Access Control (RBAC) ---
  isAdminUser(user?: ActiveUser | null): boolean {
    if (!user) return false;
    const role = (user.role || '').toLowerCase().trim();
    return role === 'administrador' || role === 'admin' || role === 'adm';
  },

  isFinanceUser(user?: ActiveUser | null): boolean {
    if (!user) return false;
    if (this.isAdminUser(user)) return true; // Administrador herda acesso e poderes da auditoria financeira
    if (user.rdvAccess?.financeiro !== undefined) return Boolean(user.rdvAccess.financeiro);
    const role = (user.role || '').toLowerCase().trim();
    return role === 'financeiro' || role === 'auditor financeiro' || role === 'gestor aprovador' || role === 'control';
  },

  isTraveler(user?: ActiveUser | null): boolean {
    if (!user) return false;
    if (user.rdvAccess?.viajante !== undefined) return Boolean(user.rdvAccess.viajante);
    const role = (user.role || '').toLowerCase().trim();
    return role === 'viajante' || role === 'colaborador';
  },

  /**
   * Determina o perfil operacional estrito do módulo Despesas de Viagem:
   * 'Administrador' | 'Financeiro' | 'Viajante'
   */
  getEffectiveProfile(user?: ActiveUser | null): RdvProfile {
    if (!user) return 'Viajante';
    if (this.isAdminUser(user)) return 'Administrador';

    const role = (user.role || '').toLowerCase().trim();
    if (
      role === 'financeiro' ||
      role === 'auditor financeiro' ||
      role === 'gestor aprovador' ||
      role === 'control' ||
      (user.rdvAccess?.financeiro && !user.rdvAccess?.viajante)
    ) {
      return 'Financeiro';
    }

    return 'Viajante';
  },

  /**
   * Retorna estritamente as abas homologadas e autorizadas para o perfil:
   * - Viajante: Painel Geral, Viagens e Relatórios, Notas e Comprovantes
   * - Financeiro: Notas e Comprovantes, Fila de Auditoria
   * - Administrador: Todas as abas
   */
  getAllowedTabsForUser(user?: ActiveUser | null): RdvTab[] {
    const profile = this.getEffectiveProfile(user);

    if (profile === 'Administrador') {
      return ['dashboard', 'rdvs', 'expenses', 'approvals', 'reembolsos', 'cartoes', 'completed', 'admin', 'settings'];
    }

    if (profile === 'Financeiro') {
      return ['approvals', 'reembolsos', 'cartoes', 'expenses', 'rdvs', 'completed', 'settings'];
    }

    // Viajante
    return ['dashboard', 'rdvs', 'expenses', 'reembolsos'];
  },

  /**
   * Valida se a aba informada é permitida para o perfil do usuário
   */
  canAccessTab(tab: RdvTab | string, user?: ActiveUser | null): boolean {
    const allowed = this.getAllowedTabsForUser(user);
    return allowed.includes(tab as RdvTab);
  },

  // Usuário exclusivamente viajante (sem acesso administrativo nem financeiro)
  isOnlyTraveler(user?: ActiveUser | null): boolean {
    if (!user) return false;
    return this.isTraveler(user) && !this.isAdminUser(user) && !this.isFinanceUser(user);
  },

  // Permissão de acesso e conferência na Auditoria Financeira
  canAuditRDV(user?: ActiveUser | null): boolean {
    if (!user) return false;
    return this.isAdminUser(user) || this.isFinanceUser(user);
  },

  // Permissão de aprovação/rejeição/estorno na Auditoria Financeira
  canApproveRDV(user?: ActiveUser | null): boolean {
    if (!user) return false;
    return this.isAdminUser(user) || this.isFinanceUser(user);
  },

  canCreateRDV(user?: ActiveUser | null): boolean {
    if (!user) return false;
    return this.isAdminUser(user) || this.isTraveler(user);
  },

  canManageExpenses(user?: ActiveUser | null): boolean {
    if (!user) return false;
    return this.isAdminUser(user) || this.isTraveler(user) || this.isFinanceUser(user);
  },

  createRDV(rdv: RDVReport, user?: ActiveUser | null): RDVReport {
    if (!this.canCreateRDV(user)) {
      const role = user?.role || 'Desconhecido';
      throw new Error(`Permissão negada (403): O perfil ${role} não possui permissão para cadastrar novas viagens ou RDVs. Apenas o perfil Viajante pode criar relatórios de viagem.`);
    }
    const current = this.getRDVs();
    const updated = [rdv, ...current.filter(r => r.id !== rdv.id)];
    this.saveRDVs(updated);
    return rdv;
  },

  canAccessRDV(user?: ActiveUser | null, rdv?: RDVReport): boolean {
    if (!user || !rdv) return false;
    if (this.isAdminUser(user) || this.isFinanceUser(user)) return true;
    const userEmail = user.email.trim().toLowerCase();
    const rdvEmail = (rdv.employeeEmail || '').trim().toLowerCase();
    if (userEmail && rdvEmail && userEmail === rdvEmail) return true;
    if (user.name && rdv.employeeName && rdv.employeeName.toLowerCase().trim() === user.name.toLowerCase().trim()) return true;
    if (Array.isArray(rdv.participants) && rdv.participants.some(p => p.email && p.email.trim().toLowerCase() === userEmail)) {
      return true;
    }
    return false;
  },

  getRDVParticipants(rdv: RDVReport): RDVParticipant[] {
    if (Array.isArray(rdv.participants) && rdv.participants.length > 0) {
      return rdv.participants;
    }
    return [{
      name: rdv.employeeName,
      email: rdv.employeeEmail,
      department: rdv.department,
      isCreator: true
    }];
  },

  /**
   * Verifica se a viagem está concluída / finalizada
   */
  isRDVCompleted(rdv?: RDVReport | null): boolean {
    if (!rdv) return false;
    return rdv.status === 'Aprovado' || rdv.status === 'Reembolsado' || rdv.status === 'Rejeitado' || rdv.status === 'Cancelado';
  },

  /**
   * Verifica se a viagem está em andamento
   */
  isRDVInProgress(rdv?: RDVReport | null): boolean {
    if (!rdv) return false;
    return rdv.status === 'Rascunho' || rdv.status === 'Em Análise' || rdv.status === 'Devolvido para Correção';
  },

  /**
   * Permissão para editar os dados gerais da viagem
   */
  canEditRDV(user?: ActiveUser | null, rdv?: RDVReport | null): boolean {
    if (!user || !rdv) return false;
    if (this.isRDVCompleted(rdv)) return false;
    if (this.isAdminUser(user)) return true;
    const userEmail = user.email.trim().toLowerCase();
    return (rdv.employeeEmail || '').trim().toLowerCase() === userEmail;
  },

  /**
   * Permissão para excluir ou solicitar cancelamento da viagem
   */
  canDeleteRDV(user?: ActiveUser | null, rdv?: RDVReport | null): boolean {
    if (!user || !rdv) return false;
    if (this.isAdminUser(user)) return true;
    const userEmail = user.email.trim().toLowerCase();
    const isOwner = (rdv.employeeEmail || '').trim().toLowerCase() === userEmail;
    if (isOwner && (rdv.status === 'Rascunho' || rdv.status === 'Devolvido para Correção')) {
      return true;
    }
    return false;
  },

  canEditExpense(user?: ActiveUser | null, expense?: Expense, rdv?: RDVReport): boolean {
    if (!user || !expense) return false;
    // Se o RDV associado está finalizado, notas e despesas não podem ser alteradas
    if (rdv && this.isRDVCompleted(rdv)) return false;
    if (this.isAdminUser(user) || this.isFinanceUser(user)) return true;
    const userEmail = user.email.trim().toLowerCase();
    if (expense.userEmail) {
      return expense.userEmail.trim().toLowerCase() === userEmail;
    }
    if (rdv) {
      const rdvEmail = (rdv.employeeEmail || '').trim().toLowerCase();
      return rdvEmail === userEmail;
    }
    return false;
  },

  /**
   * Exclusão segura de viagem:
   * - Se for rascunho sem despesas/notas vinculadas: exclusão física do registro
   * - Se possuir despesas, notas ou auditoria: cancelamento seguro (exclusão lógica),
   *   preservando integralmente os documentos fiscais e registros de auditoria
   */
  deleteRDV(
    rdvId: string,
    activeUser?: ActiveUser | null
  ): { success: boolean; mode: 'deleted' | 'cancelled'; error?: string; message: string } {
    const rdvs = this.getRDVs();
    const rdv = rdvs.find(r => r.id === rdvId);
    if (!rdv) {
      return { success: false, mode: 'deleted', error: 'Viagem não encontrada.', message: 'Viagem não encontrada.' };
    }

    if (!this.canDeleteRDV(activeUser, rdv)) {
      return { success: false, mode: 'deleted', error: 'Permissão negada para excluir esta viagem.', message: 'Você não tem permissão para excluir esta viagem.' };
    }

    const expenses = this.getExpenses().filter(e => e.rdvId === rdvId);
    const mileage = this.getMileage().filter(m => m.rdvId === rdvId);
    const hasFinancialRecords = expenses.length > 0 || mileage.length > 0 || (rdv.history && rdv.history.length > 1);

    if (rdv.status === 'Rascunho' && !hasFinancialRecords) {
      const updatedRdvs = rdvs.filter(r => r.id !== rdvId);
      this.saveRDVs(updatedRdvs);
      if (activeUser) {
        this.addAdminAuditLog({
          adminName: activeUser.name,
          adminEmail: activeUser.email,
          action: 'Exclusão de Rascunho de Viagem',
          targetUserEmail: rdv.employeeEmail,
          details: `Viagem em rascunho ${rdv.code} (${rdv.destination}) excluída permanentemente sem registros vinculados.`
        });
      }
      return {
        success: true,
        mode: 'deleted',
        message: `Rascunho da viagem ${rdv.code} excluído com sucesso.`
      };
    }

    // Cancelamento lógico seguro com preservação documental
    const now = new Date().toISOString();
    const updatedHistory = [
      ...(rdv.history || []),
      {
        id: `AUDIT-CANCEL-${Date.now()}`,
        date: now,
        user: activeUser?.name || 'Administrador',
        role: activeUser?.role || 'Administrador',
        action: 'Viagem Cancelada / Excluída',
        comment: `Viagem cancelada com preservação integral de ${expenses.length} comprovante(s)/despesa(s) para fins fiscais e de auditoria.`
      }
    ];

    const updatedRdvs = rdvs.map(r => {
      if (r.id === rdvId) {
        return {
          ...r,
          status: 'Cancelado' as RDVStatus,
          updatedAt: now,
          history: updatedHistory
        };
      }
      return r;
    });

    this.saveRDVs(updatedRdvs);

    if (activeUser) {
      this.addAdminAuditLog({
        adminName: activeUser.name,
        adminEmail: activeUser.email,
        action: 'Cancelamento Seguro de Viagem',
        targetUserEmail: rdv.employeeEmail,
        details: `Viagem ${rdv.code} (${rdv.destination}) cancelada. Preservadas ${expenses.length} nota(s) e ${mileage.length} trecho(s) de km.`
      });
    }

    return {
      success: true,
      mode: 'cancelled',
      message: `Viagem ${rdv.code} cancelada com sucesso. Notas e registros de auditoria foram preservados.`
    };
  },

  filterRDVsForUser(user?: ActiveUser | null, rdvs: RDVReport[] = []): RDVReport[] {
    if (!user) return [];
    if (this.isAdminUser(user) || this.isFinanceUser(user)) return rdvs;
    return rdvs.filter(r => this.canAccessRDV(user, r));
  },

  filterExpensesForUser(user?: ActiveUser | null, expenses: Expense[] = [], rdvs: RDVReport[] = []): Expense[] {
    if (!user) return [];
    if (this.isAdminUser(user) || this.isFinanceUser(user)) return expenses;
    const userEmail = user.email.trim().toLowerCase();
    const allowedRdvMap = new Map<string, RDVReport>(this.filterRDVsForUser(user, rdvs).map(r => [r.id, r]));

    return expenses.filter(e => {
      if (!e.rdvId) return false;
      const rdv = allowedRdvMap.get(e.rdvId);
      if (!rdv) return false;
      // Retorna as despesas lançadas pelo usuário logado ou despesas legadas do próprio RDV dele
      if (e.userEmail) {
        return e.userEmail.trim().toLowerCase() === userEmail;
      }
      return (rdv.employeeEmail || '').trim().toLowerCase() === userEmail;
    });
  },

  resetAllData(): void {
    localStorage.removeItem(STORAGE_KEYS.RDVS);
    localStorage.removeItem(STORAGE_KEYS.EXPENSES);
    localStorage.removeItem(STORAGE_KEYS.MILEAGE);
    localStorage.removeItem(STORAGE_KEYS.POLICY);
    this.saveRDVs(SAMPLE_RDVS);
    this.saveExpenses(SAMPLE_EXPENSES);
    this.saveMileage(SAMPLE_MILEAGE);
    this.savePolicy(DEFAULT_POLICY);
  },

  exportBackupJson(): string {
    const payload = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      rdvs: this.getRDVs(),
      expenses: this.getExpenses(),
      mileage: this.getMileage(),
      policy: this.getPolicy()
    };
    return JSON.stringify(payload, null, 2);
  },

  importBackupJson(jsonString: string): boolean {
    try {
      const parsed = JSON.parse(jsonString);
      if (Array.isArray(parsed.rdvs) && Array.isArray(parsed.expenses)) {
        this.saveRDVs(parsed.rdvs);
        this.saveExpenses(parsed.expenses);
        if (Array.isArray(parsed.mileage)) this.saveMileage(parsed.mileage);
        if (parsed.policy) this.savePolicy(parsed.policy);
        return true;
      }
      return false;
    } catch (e) {
      console.error('Import backup failed:', e);
      return false;
    }
  }
};

export function isCorporateCardVisa5945(method?: string): boolean {
  if (!method) return false;
  const m = method.toLowerCase();
  return m.includes('5945');
}

export function isCorporateCardAmex69(method?: string): boolean {
  if (!method) return false;
  const m = method.toLowerCase();
  return m.includes('amex') || m.includes('69');
}

export function isCorporateCardVisa5947(method?: string): boolean {
  if (!method) return false;
  const m = method.toLowerCase();
  return m.includes('5947');
}

export function isInvoicedCnpj(method?: string): boolean {
  if (!method) return false;
  const m = method.toLowerCase();
  return m.includes('faturad');
}

export function isOwnResource(method?: string): boolean {
  if (!method) return true;
  if (isCorporateCardVisa5945(method) || isCorporateCardAmex69(method) || isCorporateCardVisa5947(method) || isInvoicedCnpj(method)) {
    return false;
  }
  return true;
}

/**
 * Calculates total expenses, mileage and financial balance for an RDV
 * Regra estrita da Controladoria: Somente despesas pagas com Recurso Próprio (+ km) são reembolsáveis.
 * Cartões corporativos (VISA 5945, AMEX 69, VISA 5947) e faturamento CNPJ nunca geram reembolso ao colaborador.
 */
export function calculateRDVFinancials(rdv: RDVReport, allExpenses: Expense[], allMileage: MileageRecord[]): RDVReport {
  const rdvExpenses = allExpenses.filter(e => e.rdvId === rdv.id);
  const rdvMileage = allMileage.filter(m => m.rdvId === rdv.id);

  const totalExpenses = rdvExpenses.reduce((acc, curr) => acc + (curr.totalAmount || 0), 0);
  const totalMileage = rdvMileage.reduce((acc, curr) => acc + (curr.totalAmount || 0), 0);

  let totalVisa5945 = 0;
  let totalAmex69 = 0;
  let totalVisa5947 = 0;
  let totalFaturadoCnpj = 0;
  let totalRecursoProprio = 0;

  for (const exp of rdvExpenses) {
    const amt = exp.totalAmount || 0;
    const pm = exp.paymentMethod || '';
    if (isCorporateCardVisa5945(pm)) {
      totalVisa5945 += amt;
    } else if (isCorporateCardAmex69(pm)) {
      totalAmex69 += amt;
    } else if (isCorporateCardVisa5947(pm)) {
      totalVisa5947 += amt;
    } else if (isInvoicedCnpj(pm)) {
      totalFaturadoCnpj += amt;
    } else {
      totalRecursoProprio += amt;
    }
  }

  // Apenas despesas com Recurso Próprio (+ quilometragem pessoal) geram reembolso ao colaborador
  const totalReimbursable = totalRecursoProprio + totalMileage;
  const advance = rdv.advanceAmount || 0;
  const finalBalance = totalReimbursable - advance;
  const refundDue = finalBalance < 0 ? Math.abs(finalBalance) : 0;
  const additionalReimbursementDue = finalBalance > 0 ? finalBalance : 0;

  return {
    ...rdv,
    totalExpenses: Number(totalExpenses.toFixed(2)),
    totalMileage: Number(totalMileage.toFixed(2)),
    netBalance: Number(finalBalance.toFixed(2)),
    corporateCardTotals: {
      visa5945: Number(totalVisa5945.toFixed(2)),
      amex69: Number(totalAmex69.toFixed(2)),
      visa5947: Number(totalVisa5947.toFixed(2)),
      faturadoCnpj: Number(totalFaturadoCnpj.toFixed(2)),
      recursoProprio: Number(totalRecursoProprio.toFixed(2))
    },
    financialBreakdown: {
      totalExpenses: Number(totalExpenses.toFixed(2)),
      totalVisa5945: Number(totalVisa5945.toFixed(2)),
      totalAmex69: Number(totalAmex69.toFixed(2)),
      totalVisa5947: Number(totalVisa5947.toFixed(2)),
      totalFaturadoCnpj: Number(totalFaturadoCnpj.toFixed(2)),
      totalRecursoProprio: Number(totalRecursoProprio.toFixed(2)),
      totalReimbursable: Number(totalReimbursable.toFixed(2)),
      advanceAmount: Number(advance.toFixed(2)),
      finalBalance: Number(finalBalance.toFixed(2)),
      refundDue: Number(refundDue.toFixed(2)),
      additionalReimbursementDue: Number(additionalReimbursementDue.toFixed(2))
    }
  };
}

/**
 * Detects duplicate receipts by matching CNPJ + ReceiptNumber OR matching (Date + Total Amount + Establishment)
 */
export function detectDuplicateReceipt(
  candidate: { establishment: string; cnpj?: string; receiptNumber?: string; fiscalKey?: string; date: string; totalAmount: number },
  existingExpenses: Expense[],
  currentExpenseId?: string
): { isDuplicate: boolean; matchedExpense?: Expense; reason?: string } {
  const cleanCnpj = candidate.cnpj ? candidate.cnpj.replace(/\D/g, '') : '';
  const cleanNum = candidate.receiptNumber ? candidate.receiptNumber.trim().toLowerCase() : '';
  const cleanKey = candidate.fiscalKey ? candidate.fiscalKey.replace(/\D/g, '') : '';

  for (const exp of existingExpenses) {
    if (currentExpenseId && exp.id === currentExpenseId) continue;

    // Check 0: Exact 44-digit NF-e / NFC-e Fiscal Key match
    const expKey = exp.fiscalKey ? exp.fiscalKey.replace(/\D/g, '') : '';
    if (cleanKey.length === 44 && expKey.length === 44 && cleanKey === expKey) {
      return {
        isDuplicate: true,
        matchedExpense: exp,
        reason: `Nota fiscal idêntica já cadastrada com a mesma Chave de Acesso SEFAZ (${cleanKey.slice(0, 8)}...${cleanKey.slice(-6)}) no valor de R$ ${exp.totalAmount.toFixed(2)}.`
      };
    }

    // Check 1: exact CNPJ and receipt number match
    const expCnpj = exp.cnpj ? exp.cnpj.replace(/\D/g, '') : '';
    const expNum = exp.receiptNumber ? exp.receiptNumber.trim().toLowerCase() : '';

    if (cleanCnpj && cleanNum && cleanCnpj.length >= 11 && cleanNum.length >= 3) {
      if (cleanCnpj === expCnpj && cleanNum === expNum) {
        return {
          isDuplicate: true,
          matchedExpense: exp,
          reason: `Nota fiscal idêntica já cadastrada com mesmo CNPJ (${candidate.cnpj}) e número de comprovante (${candidate.receiptNumber}) no valor de R$ ${exp.totalAmount.toFixed(2)}.`
        };
      }
    }

    // Check 2: Same date + exactly same amount + similar establishment name
    if (
      exp.date === candidate.date &&
      Math.abs(exp.totalAmount - candidate.totalAmount) < 0.05
    ) {
      const name1 = candidate.establishment.toLowerCase().trim();
      const name2 = exp.establishment.toLowerCase().trim();
      if (name1 && name2 && (name1.includes(name2) || name2.includes(name1) || name1.slice(0, 8) === name2.slice(0, 8))) {
        return {
          isDuplicate: true,
          matchedExpense: exp,
          reason: `Possível despesa duplicada: valor idêntico (R$ ${candidate.totalAmount.toFixed(2)}) na mesma data (${candidate.date}) no estabelecimento "${exp.establishment}".`
        };
      }
    }
  }

  return { isDuplicate: false };
}

/**
 * Validates corporate policies for a given expense
 */
export function auditExpensePolicies(
  expense: { category: string; totalAmount: number; isFiscalDocument: boolean; cnpj?: string },
  policy: CompanyPolicy
): string[] {
  const violations: string[] = [];

  if (expense.category === 'Alimentação' && expense.totalAmount > policy.maxDailyMeal) {
    const diff = (expense.totalAmount - policy.maxDailyMeal).toFixed(2);
    violations.push(`Valor da refeição (R$ ${expense.totalAmount.toFixed(2)}) ultrapassa o teto corporativo diário de R$ ${policy.maxDailyMeal.toFixed(2)} em R$ ${diff}. Justificativa necessária.`);
  }

  if (expense.category === 'Hospedagem' && expense.totalAmount > policy.maxHotelDaily) {
    violations.push(`Valor de diária de hotel excede a política corporativa (limite de R$ ${policy.maxHotelDaily.toFixed(2)}).`);
  }

  if (expense.totalAmount >= policy.requireFiscalDocAbove && !expense.isFiscalDocument) {
    violations.push(`Despesas acima de R$ ${policy.requireFiscalDocAbove.toFixed(2)} exigem Nota Fiscal oficial (NFC-e / NF-e / NFS-e com CNPJ). Recibo simples pode ser glosado pela auditoria.`);
  }

  return violations;
}
