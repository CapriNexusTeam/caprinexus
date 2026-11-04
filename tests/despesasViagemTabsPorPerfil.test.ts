import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import { StorageService, ActiveUser, RdvTab } from '../src/components/despesasViagem/services/storage';

// Mock de localStorage resiliente para ambiente Node.js
const memoryStore: Record<string, string> = {};
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = {
    getItem: (key: string) => memoryStore[key] || null,
    setItem: (key: string, val: string) => { memoryStore[key] = String(val); },
    removeItem: (key: string) => { delete memoryStore[key]; },
    clear: () => {
      for (const k in memoryStore) {
        delete memoryStore[k];
      }
    }
  };
}

describe('Módulo Despesas de Viagem — Visibilidade Estrita de Abas por Perfil e RBAC', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('1. Perfil VIAJANTE: deve exibir somente Painel Geral, Viagens e Relatórios e Notas e Comprovantes', () => {
    const viajante: ActiveUser = {
      id: 'usr-viajante-1',
      name: 'Carlos Viajante',
      email: 'carlos@caprinexus.com.br',
      role: 'Viajante',
      department: 'Operações'
    };

    const profile = StorageService.getEffectiveProfile(viajante);
    assert.strictEqual(profile, 'Viajante');

    const allowedTabs = StorageService.getAllowedTabsForUser(viajante);
    assert.deepStrictEqual(allowedTabs, ['dashboard', 'rdvs', 'expenses']);

    // Validações de acesso permitidas
    assert.strictEqual(StorageService.canAccessTab('dashboard', viajante), true);
    assert.strictEqual(StorageService.canAccessTab('rdvs', viajante), true);
    assert.strictEqual(StorageService.canAccessTab('expenses', viajante), true);

    // Validações de acesso bloqueadas
    assert.strictEqual(StorageService.canAccessTab('approvals', viajante), false);
    assert.strictEqual(StorageService.canAccessTab('completed', viajante), false);
    assert.strictEqual(StorageService.canAccessTab('admin', viajante), false);
    assert.strictEqual(StorageService.canAccessTab('settings', viajante), false);
  });

  it('2. Perfil FINANCEIRO: deve exibir somente Notas e Comprovantes e Fila de Auditoria', () => {
    const financeiro: ActiveUser = {
      id: 'usr-fin-1',
      name: 'Mariana Financeiro',
      email: 'mariana.fin@caprinexus.com.br',
      role: 'Financeiro',
      department: 'Controladoria e Finanças'
    };

    const profile = StorageService.getEffectiveProfile(financeiro);
    assert.strictEqual(profile, 'Financeiro');

    const allowedTabs = StorageService.getAllowedTabsForUser(financeiro);
    assert.deepStrictEqual(allowedTabs, ['expenses', 'approvals']);

    // Validações de acesso permitidas
    assert.strictEqual(StorageService.canAccessTab('expenses', financeiro), true);
    assert.strictEqual(StorageService.canAccessTab('approvals', financeiro), true);

    // Validações de acesso bloqueadas (sem dashboard, rdvs, admin, settings, etc.)
    assert.strictEqual(StorageService.canAccessTab('dashboard', financeiro), false);
    assert.strictEqual(StorageService.canAccessTab('rdvs', financeiro), false);
    assert.strictEqual(StorageService.canAccessTab('completed', financeiro), false);
    assert.strictEqual(StorageService.canAccessTab('admin', financeiro), false);
    assert.strictEqual(StorageService.canAccessTab('settings', financeiro), false);
  });

  it('3. Perfil ADMINISTRADOR: deve ter acesso a todas as abas homologadas', () => {
    const admin: ActiveUser = {
      id: 'usr-adm-1',
      name: 'Diretor Admin',
      email: 'admin@caprinexus.com.br',
      role: 'Administrador',
      department: 'Diretoria'
    };

    const profile = StorageService.getEffectiveProfile(admin);
    assert.strictEqual(profile, 'Administrador');

    const allowedTabs = StorageService.getAllowedTabsForUser(admin);
    assert.deepStrictEqual(allowedTabs, [
      'dashboard',
      'rdvs',
      'expenses',
      'approvals',
      'completed',
      'admin',
      'settings'
    ]);

    // Todas as abas são autorizadas
    const allTabs: RdvTab[] = ['dashboard', 'rdvs', 'expenses', 'approvals', 'completed', 'admin', 'settings'];
    allTabs.forEach(tab => {
      assert.strictEqual(StorageService.canAccessTab(tab, admin), true);
    });
  });

  it('4. Resolução de perfil e herança de papéis do CapriNexus (aliases corporativos)', () => {
    const userRoleAdmin: ActiveUser = {
      name: 'Adm 2',
      email: 'adm2@capri.com',
      role: 'admin' as any,
      department: 'TI'
    };
    assert.strictEqual(StorageService.getEffectiveProfile(userRoleAdmin), 'Administrador');

    const userRoleControl: ActiveUser = {
      name: 'Auditor Control',
      email: 'auditor@capri.com',
      role: 'control' as any,
      department: 'Controladoria'
    };
    assert.strictEqual(StorageService.getEffectiveProfile(userRoleControl), 'Financeiro');

    const userRdvAccessFin: ActiveUser = {
      name: 'Colaborador Especial',
      email: 'colab@capri.com',
      role: 'Colaborador',
      department: 'Operações',
      rdvAccess: { financeiro: true, viajante: false }
    };
    assert.strictEqual(StorageService.getEffectiveProfile(userRdvAccessFin), 'Financeiro');
  });

  it('5. Transição imediata de abas após alteração de perfil de usuário na Gestão', () => {
    const user: ActiveUser = {
      id: 'usr-dinamico',
      name: 'Lucas Souza',
      email: 'lucas@caprinexus.com.br',
      role: 'Viajante',
      department: 'Operações'
    };

    // 1. Inicialmente Viajante
    let allowed = StorageService.getAllowedTabsForUser(user);
    assert.deepStrictEqual(allowed, ['dashboard', 'rdvs', 'expenses']);
    assert.strictEqual(StorageService.canAccessTab('approvals', user), false);

    // 2. Administrador altera perfil para Financeiro
    const userAtualizadoFinanceiro: ActiveUser = {
      ...user,
      role: 'Financeiro',
      rdvAccess: { financeiro: true, viajante: false }
    };
    allowed = StorageService.getAllowedTabsForUser(userAtualizadoFinanceiro);
    assert.deepStrictEqual(allowed, ['expenses', 'approvals']);
    assert.strictEqual(StorageService.canAccessTab('approvals', userAtualizadoFinanceiro), true);
    assert.strictEqual(StorageService.canAccessTab('dashboard', userAtualizadoFinanceiro), false);

    // 3. Administrador promove para Administrador
    const userPromovidoAdmin: ActiveUser = {
      ...user,
      role: 'Administrador'
    };
    allowed = StorageService.getAllowedTabsForUser(userPromovidoAdmin);
    assert.strictEqual(allowed.includes('admin'), true);
    assert.strictEqual(allowed.includes('settings'), true);
    assert.strictEqual(StorageService.canAccessTab('settings', userPromovidoAdmin), true);
  });

  it('6. Aba padrão inicial é sempre a primeira permitida pelo perfil', () => {
    const viajante: ActiveUser = {
      name: 'Viajante',
      email: 'v@c.com',
      role: 'Viajante',
      department: 'Logística'
    };
    const allowedViajante = StorageService.getAllowedTabsForUser(viajante);
    assert.strictEqual(allowedViajante[0], 'dashboard');

    const financeiro: ActiveUser = {
      name: 'Fin',
      email: 'f@c.com',
      role: 'Financeiro',
      department: 'Financeiro'
    };
    const allowedFinanceiro = StorageService.getAllowedTabsForUser(financeiro);
    assert.strictEqual(allowedFinanceiro[0], 'expenses');

    const admin: ActiveUser = {
      name: 'Admin',
      email: 'a@c.com',
      role: 'Administrador',
      department: 'Diretoria'
    };
    const allowedAdmin = StorageService.getAllowedTabsForUser(admin);
    assert.strictEqual(allowedAdmin[0], 'dashboard');
  });
});

