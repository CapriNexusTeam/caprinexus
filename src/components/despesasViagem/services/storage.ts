import { CompanyPolicy, Expense, MileageRecord, RDVReport, RDVParticipant } from '../types/rdv';
import { DEFAULT_POLICY, SAMPLE_EXPENSES, SAMPLE_MILEAGE, SAMPLE_RDVS } from './sampleData';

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

  saveRDVs(rdvs: RDVReport[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.RDVS, JSON.stringify(rdvs));
    } catch (e) {
      console.error('Error saving RDVs:', e);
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
      localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(expenses));
    } catch (e) {
      console.error('Error saving expenses:', e);
    }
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
    } catch (e) {
      console.error('Error saving mileage:', e);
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

  registerUser(user: ActiveUser, adminUser?: ActiveUser): ActiveUser {
    const users = this.getUsers();
    const existing = users.find(u => u.email.trim().toLowerCase() === user.email.trim().toLowerCase());
    if (existing) {
      // Do not overwrite existing role or permissions!
      return existing;
    }
    const newUser: ActiveUser = {
      ...user,
      id: user.id || `usr-${Date.now()}`,
      status: user.status || 'Ativo',
      createdAt: user.createdAt || new Date().toISOString()
    };
    const updated = [...users, newUser];
    this.saveUsers(updated);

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
    if (idx === -1) return false;

    const previous = users[idx];
    users[idx] = { ...previous, ...updatedUser };
    this.saveUsers(users);

    if (adminUser) {
      this.addAdminAuditLog({
        adminName: adminUser.name,
        adminEmail: adminUser.email,
        action: 'Alteração Cadastral / Perfil',
        targetUserEmail: updatedUser.email,
        details: `Alterado perfil/dados de ${previous.name}: cargo ${previous.role} -> ${updatedUser.role}, status ${previous.status || 'Ativo'} -> ${updatedUser.status || 'Ativo'}`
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
    return this.isAdminUser(user) || this.isTraveler(user);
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

  canEditExpense(user?: ActiveUser | null, expense?: Expense, rdv?: RDVReport): boolean {
    if (!user || !expense) return false;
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

/**
 * Calculates total expenses, mileage and financial balance for an RDV
 */
export function calculateRDVFinancials(rdv: RDVReport, allExpenses: Expense[], allMileage: MileageRecord[]): RDVReport {
  const rdvExpenses = allExpenses.filter(e => e.rdvId === rdv.id);
  const rdvMileage = allMileage.filter(m => m.rdvId === rdv.id);

  const totalExpenses = rdvExpenses.reduce((acc, curr) => acc + (curr.totalAmount || 0), 0);
  const totalMileage = rdvMileage.reduce((acc, curr) => acc + (curr.totalAmount || 0), 0);
  const totalSpent = totalExpenses + totalMileage;
  const advance = rdv.advanceAmount || 0;
  // If totalSpent > advance: positive (company must reimburse employee)
  // If totalSpent < advance: negative (employee must refund excess to company)
  const netBalance = totalSpent - advance;

  return {
    ...rdv,
    totalExpenses,
    totalMileage,
    netBalance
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
