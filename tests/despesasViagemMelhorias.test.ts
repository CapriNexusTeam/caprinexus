import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import { StorageService, ActiveUser, UserRole } from '../src/components/despesasViagem/services/storage';
import { RDVReport, Expense, MileageRecord } from '../src/components/despesasViagem/types/rdv';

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

describe('Módulo Despesas de Viagem — Gestão de Usuários, Exclusão Segura e Aba Finalizados', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('1. Deve alterar perfil de usuário de Viajante para Administrador com sucesso', async () => {
    const adminExecutor: ActiveUser = {
      id: 'admin-01',
      name: 'Diretor Admin',
      email: 'admin@caprinexus.com.br',
      role: 'Administrador',
      department: 'Diretoria'
    };

    const viajante: ActiveUser = {
      id: 'user-teste-01',
      name: 'João Viajante',
      email: 'joao.silva@caprinexus.com.br',
      role: 'Viajante',
      department: 'Operações'
    };

    StorageService.addUser(viajante, adminExecutor);
    const antes = StorageService.getUserByEmail('joao.silva@caprinexus.com.br');
    assert.strictEqual(antes?.role, 'Viajante');
    assert.strictEqual(StorageService.isTraveler(antes!), true);
    assert.strictEqual(StorageService.isAdminUser(antes!), false);

    // Alteração para Administrador
    const alterado = StorageService.updateUser(
      {
        ...viajante,
        role: 'Administrador'
      },
      adminExecutor
    );
    assert.strictEqual(alterado, true);

    const depois = StorageService.getUserByEmail('joao.silva@caprinexus.com.br');
    assert.strictEqual(depois?.role, 'Administrador');
    assert.strictEqual(StorageService.isAdminUser(depois!), true);
    assert.strictEqual(depois?.rdvAccess?.financeiro, true);
    assert.strictEqual(depois?.rdvAccess?.viajante, true);
  });

  it('2. Deve alterar perfil de usuário de Administrador para Financeiro com sucesso', async () => {
    const adminExecutor: ActiveUser = {
      id: 'admin-01',
      name: 'Diretor Admin',
      email: 'admin@caprinexus.com.br',
      role: 'Administrador',
      department: 'Diretoria'
    };

    const usuario: ActiveUser = {
      id: 'user-teste-02',
      name: 'Mariana Finanças',
      email: 'mariana.fin@caprinexus.com.br',
      role: 'Administrador',
      department: 'Controladoria'
    };

    StorageService.addUser(usuario, adminExecutor);
    assert.strictEqual(StorageService.getUserByEmail('mariana.fin@caprinexus.com.br')?.role, 'Administrador');

    // Alteração para Financeiro
    const alterado = StorageService.updateUser(
      {
        ...usuario,
        role: 'Financeiro'
      },
      adminExecutor
    );
    assert.strictEqual(alterado, true);

    const depois = StorageService.getUserByEmail('mariana.fin@caprinexus.com.br');
    assert.strictEqual(depois?.role, 'Financeiro');
    assert.strictEqual(StorageService.isFinanceUser(depois!), true);
    assert.strictEqual(StorageService.isAdminUser(depois!), false);
    assert.strictEqual(depois?.rdvAccess?.financeiro, true);
  });

  it('3. Deve alterar perfil de usuário de Financeiro para Viajante com sucesso', async () => {
    const adminExecutor: ActiveUser = {
      id: 'admin-01',
      name: 'Diretor Admin',
      email: 'admin@caprinexus.com.br',
      role: 'Administrador',
      department: 'Diretoria'
    };

    const usuario: ActiveUser = {
      id: 'user-teste-03',
      name: 'Carlos Santos',
      email: 'carlos.santos@caprinexus.com.br',
      role: 'Financeiro',
      department: 'Controladoria'
    };

    StorageService.addUser(usuario, adminExecutor);
    assert.strictEqual(StorageService.getUserByEmail('carlos.santos@caprinexus.com.br')?.role, 'Financeiro');

    // Alteração para Viajante
    const alterado = StorageService.updateUser(
      {
        ...usuario,
        role: 'Viajante'
      },
      adminExecutor
    );
    assert.strictEqual(alterado, true);

    const depois = StorageService.getUserByEmail('carlos.santos@caprinexus.com.br');
    assert.strictEqual(depois?.role, 'Viajante');
    assert.strictEqual(StorageService.isTraveler(depois!), true);
    assert.strictEqual(StorageService.isFinanceUser(depois!), false);
    assert.strictEqual(depois?.rdvAccess?.viajante, true);
    assert.strictEqual(depois?.rdvAccess?.financeiro, false);
  });

  it('4. Ao atualizar a página e recarregar os dados, as alterações devem continuar salvas', async () => {
    const adminExecutor: ActiveUser = {
      id: 'admin-01',
      name: 'Diretor Admin',
      email: 'admin@caprinexus.com.br',
      role: 'Administrador',
      department: 'Diretoria'
    };

    const usuario: ActiveUser = {
      id: 'user-teste-04',
      name: 'Renata Castro',
      email: 'renata.castro@caprinexus.com.br',
      role: 'Viajante',
      department: 'Comercial'
    };

    StorageService.addUser(usuario, adminExecutor);
    StorageService.updateUser({ ...usuario, role: 'Financeiro' }, adminExecutor);

    // Simula reload do navegador/leitura limpa do storage
    const usersCarregados = StorageService.getUsers();
    const renata = usersCarregados.find(u => u.email === 'renata.castro@caprinexus.com.br');
    assert.ok(renata, 'Usuário deve constar na base');
    assert.strictEqual(renata?.role, 'Financeiro');
    assert.strictEqual(renata?.rdvAccess?.financeiro, true);
  });

  it('5. Cada perfil deve receber exatamente as permissões e funcionalidades correspondentes', () => {
    const viajante: ActiveUser = {
      id: 'u-trav',
      name: 'Viajante Padrão',
      email: 'trav@caprinexus.com.br',
      role: 'Viajante',
      department: 'Vendas',
      rdvAccess: { viajante: true, financeiro: false }
    };

    const financeiro: ActiveUser = {
      id: 'u-fin',
      name: 'Auditor Finanças',
      email: 'fin@caprinexus.com.br',
      role: 'Financeiro',
      department: 'Financeiro',
      rdvAccess: { viajante: false, financeiro: true }
    };

    const admin: ActiveUser = {
      id: 'u-adm',
      name: 'Gestor Global',
      email: 'adm@caprinexus.com.br',
      role: 'Administrador',
      department: 'TI',
      rdvAccess: { viajante: true, financeiro: true }
    };

    // Viajante pode criar RDVs e notas, mas NÃO pode auditar
    assert.strictEqual(StorageService.canCreateRDV(viajante), true);
    assert.strictEqual(StorageService.canManageExpenses(viajante), true);
    assert.strictEqual(StorageService.canAuditRDV(viajante), false);

    // Financeiro pode auditar, mas NÃO cadastra novas viagens como viajante
    assert.strictEqual(StorageService.canAuditRDV(financeiro), true);
    assert.strictEqual(StorageService.isFinanceUser(financeiro), true);
    assert.strictEqual(StorageService.canCreateRDV(financeiro), false);

    // Administrador tem governança plena
    assert.strictEqual(StorageService.isAdminUser(admin), true);
    assert.strictEqual(StorageService.canAuditRDV(admin), true);
    assert.strictEqual(StorageService.canManageExpenses(admin), true);
  });

  it('6. Exclusão segura: Rascunho vazio é removido fisicamente; viagem com notas é cancelada preservando comprovantes e histórico', () => {
    const admin: ActiveUser = {
      id: 'u-adm',
      name: 'Gestor Global',
      email: 'adm@caprinexus.com.br',
      role: 'Administrador',
      department: 'TI'
    };

    // 6.1 Rascunho vazio
    const rdvVazio: RDVReport = {
      id: 'rdv-vazio-01',
      code: 'RDV-2026-901',
      title: 'Visita Cancelada Sem Gastos',
      destination: 'Londrina - PR',
      purpose: 'Reunião',
      employeeName: 'João Silva',
      employeeEmail: 'joao.silva@caprinexus.com.br',
      department: 'Vendas',
      departureDate: '2026-11-10',
      returnDate: '2026-11-12',
      status: 'Rascunho',
      advanceAmount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      history: [{
        id: 'h1',
        date: new Date().toISOString(),
        user: 'João Silva',
        role: 'Viajante',
        action: 'Criado'
      }]
    };

    StorageService.saveRDVs([rdvVazio]);
    const resVazio = StorageService.deleteRDV('rdv-vazio-01', admin);
    assert.strictEqual(resVazio.success, true);
    assert.strictEqual(resVazio.mode, 'deleted');
    assert.strictEqual(StorageService.getRDVById('rdv-vazio-01'), undefined);

    // 6.2 Viagem com notas e histórico financeiro
    const rdvComNotas: RDVReport = {
      id: 'rdv-com-notas-02',
      code: 'RDV-2026-902',
      title: 'Feira Internacional Café',
      destination: 'Santos - SP',
      purpose: 'Feira',
      employeeName: 'João Silva',
      employeeEmail: 'joao.silva@caprinexus.com.br',
      department: 'Comercial',
      departureDate: '2026-11-01',
      returnDate: '2026-11-04',
      status: 'Em Análise',
      advanceAmount: 500,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      history: [{
        id: 'h1',
        date: new Date().toISOString(),
        user: 'João Silva',
        role: 'Viajante',
        action: 'Criado'
      }]
    };

    const despesaVinculada: Expense = {
      id: 'exp-fiscal-01',
      rdvId: 'rdv-com-notas-02',
      date: '2026-11-02',
      category: 'Hospedagem',
      establishment: 'Hotel Santos Plaza',
      paymentMethod: 'Cartão Corporativo',
      totalAmount: 380,
      items: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    StorageService.saveRDVs([rdvComNotas]);
    StorageService.saveExpenses([despesaVinculada]);

    // Executa a exclusão da viagem que possui notas
    const resComNotas = StorageService.deleteRDV('rdv-com-notas-02', admin);
    assert.strictEqual(resComNotas.success, true);
    assert.strictEqual(resComNotas.mode, 'cancelled');

    // Confirma que a viagem foi cancelada e NÃO apagou as despesas
    const rdvSalvo = StorageService.getRDVById('rdv-com-notas-02');
    assert.ok(rdvSalvo, 'A viagem com notas deve ser mantida');
    assert.strictEqual(rdvSalvo?.status, 'Cancelado');

    const despesasAposExclusao = StorageService.getExpenses();
    const expSalva = despesasAposExclusao.find(e => e.id === 'exp-fiscal-01');
    assert.ok(expSalva, 'A despesa e nota fiscal devem permanecer preservadas intactas');
    assert.strictEqual(expSalva?.rdvId, 'rdv-com-notas-02');
  });

  it('7. Finalizar uma viagem e confirmar que ela aparece na aba Finalizados e não em andamento', () => {
    const rdvFinalizado: RDVReport = {
      id: 'rdv-fin-01',
      code: 'RDV-2026-777',
      title: 'Auditoria Safra 2026',
      destination: 'Piraju - SP',
      purpose: 'Auditoria',
      employeeName: 'Mariana Santos',
      employeeEmail: 'mariana.fin@caprinexus.com.br',
      department: 'Controladoria',
      departureDate: '2026-10-15',
      returnDate: '2026-10-18',
      status: 'Aprovado',
      advanceAmount: 300,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      history: []
    };

    const rdvEmAndamento: RDVReport = {
      id: 'rdv-prog-01',
      code: 'RDV-2026-888',
      title: 'Visita Cooperativa',
      destination: 'Varginha - MG',
      purpose: 'Comercial',
      employeeName: 'João Silva',
      employeeEmail: 'joao.silva@caprinexus.com.br',
      department: 'Vendas',
      departureDate: '2026-11-20',
      returnDate: '2026-11-22',
      status: 'Rascunho',
      advanceAmount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      history: []
    };

    // Teste das funções de separação
    assert.strictEqual(StorageService.isRDVCompleted(rdvFinalizado), true);
    assert.strictEqual(StorageService.isRDVInProgress(rdvFinalizado), false);

    assert.strictEqual(StorageService.isRDVCompleted(rdvEmAndamento), false);
    assert.strictEqual(StorageService.isRDVInProgress(rdvEmAndamento), true);
  });

  it('8. Despesas, notas e relatórios de viagens finalizadas continuam acessíveis para consulta e prestação de contas, com edição bloqueada', () => {
    const viajante: ActiveUser = {
      id: 'u-trav',
      name: 'João Silva',
      email: 'joao.silva@caprinexus.com.br',
      role: 'Viajante',
      department: 'Vendas'
    };

    const rdvAprovado: RDVReport = {
      id: 'rdv-aprov-10',
      code: 'RDV-2026-100',
      title: 'Encontro de Cafeicultores',
      destination: 'Franca - SP',
      purpose: 'Comercial',
      employeeName: 'João Silva',
      employeeEmail: 'joao.silva@caprinexus.com.br',
      department: 'Vendas',
      departureDate: '2026-10-01',
      returnDate: '2026-10-03',
      status: 'Aprovado',
      advanceAmount: 200,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      history: []
    };

    const despesa: Expense = {
      id: 'exp-100',
      rdvId: 'rdv-aprov-10',
      date: '2026-10-02',
      category: 'Alimentação',
      establishment: 'Restaurante Central',
      paymentMethod: 'Cartão Corporativo',
      totalAmount: 110,
      items: [],
      userEmail: 'joao.silva@caprinexus.com.br',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    StorageService.saveRDVs([rdvAprovado]);
    StorageService.saveExpenses([despesa]);

    // 8.1 Despesa e relatório estão acessíveis para leitura
    const rdvCarregado = StorageService.getRDVById('rdv-aprov-10');
    assert.ok(rdvCarregado, 'Viagem deve ser consultável');
    const despesasCarregadas = StorageService.getExpenses().filter(e => e.rdvId === 'rdv-aprov-10');
    assert.strictEqual(despesasCarregadas.length, 1);
    assert.strictEqual(despesasCarregadas[0].establishment, 'Restaurante Central');

    // 8.2 Edição de despesas e da viagem é estritamente bloqueada por estar finalizada
    assert.strictEqual(StorageService.canEditExpense(viajante, despesa, rdvAprovado), false);
    assert.strictEqual(StorageService.canEditRDV(viajante, rdvAprovado), false);
  });
});

