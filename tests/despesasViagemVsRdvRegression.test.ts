import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { SYSTEM_MODULES, hasPermission } from '../src/rbac';
import { AppUser } from '../src/types';
import { STORAGE_KEY_RDV_RECORDS, STORAGE_KEY_RDV_LOGS } from '../src/components/rdv/types/rdv';

describe('Separação Técnica — Gestão (Despesas de Viagem) vs Operações Manutenção (RDV)', () => {

  it('1. Sidebar deve configurar entradas distintas para Gestão e Operações Manutenção', () => {
    const sidebarCode = fs.readFileSync(path.resolve('src/components/Sidebar.tsx'), 'utf8');

    // 1.1 Gestão: deve possuir despesas_viagem com ícone de cifrão (DollarSign) e label DESPESAS DE VIAGEM
    assert.ok(
      sidebarCode.includes("view: 'despesas_viagem'"),
      'Sidebar deve conter a view despesas_viagem'
    );
    assert.ok(
      sidebarCode.includes("label: 'DESPESAS DE VIAGEM'"),
      'Sidebar deve conter o label oficial DESPESAS DE VIAGEM'
    );
    assert.ok(
      sidebarCode.includes("<DollarSign"),
      'Sidebar deve utilizar o ícone financeiro DollarSign para Despesas de Viagem'
    );

    // 1.2 Operações Manutenção: deve possuir rdv com ícone Car
    assert.ok(
      sidebarCode.includes("view: 'rdv'"),
      'Sidebar deve conter a view rdv'
    );
    assert.ok(
      sidebarCode.includes("label: 'RDV — Relatório de Viagem'"),
      'Sidebar deve conter o label oficial RDV — Relatório de Viagem'
    );
    assert.ok(
      sidebarCode.includes("<Car"),
      'Sidebar deve utilizar o ícone de deslocamento/veículo Car para RDV'
    );
  });

  it('2. RBAC deve conter módulos independentes no catálogo oficial', () => {
    const modDespesas = SYSTEM_MODULES.find(m => m.id === ('despesas_viagem' as any));
    assert.ok(modDespesas, 'Catálogo RBAC deve possuir o módulo despesas_viagem');
    assert.strictEqual(modDespesas.category, 'Gestão');

    const modRdv = SYSTEM_MODULES.find(m => m.id === ('rdv' as any));
    assert.ok(modRdv, 'Catálogo RBAC deve possuir o módulo rdv');
    assert.strictEqual(modRdv.category, 'Operações Manutenção');
  });

  it('3. Permissões RBAC devem ser independentes entre usuários', () => {
    // 3.1 Usuário com acesso apenas a Despesas de Viagem
    const userOnlyDespesas: AppUser = {
      id: 'u-desp',
      username: 'usuario.financeiro',
      email: 'financeiro@caprinexus.com.br',
      role: 'requester',
      permissions: {
        despesas_viagem: ['view', 'create', 'edit']
      }
    };
    assert.strictEqual(hasPermission(userOnlyDespesas, 'despesas_viagem'), true, 'Deve acessar Despesas de Viagem');
    assert.strictEqual(hasPermission(userOnlyDespesas, 'rdv'), false, 'NÃO deve acessar RDV');

    // 3.2 Usuário com acesso apenas a RDV
    const userOnlyRdv: AppUser = {
      id: 'u-rdv',
      username: 'tecnico.manutencao',
      email: 'tecnico@caprinexus.com.br',
      role: 'manutencao',
      permissions: {
        rdv: ['view', 'create']
      }
    };
    assert.strictEqual(hasPermission(userOnlyRdv, 'rdv'), true, 'Deve acessar RDV');
    assert.strictEqual(hasPermission(userOnlyRdv, 'despesas_viagem'), false, 'NÃO deve acessar Despesas de Viagem');

    // 3.3 Usuário com acesso a ambos (ex: Admin)
    const adminUser: AppUser = {
      id: 'u-adm',
      username: 'admin.geral',
      email: 'admin@caprinexus.com.br',
      role: 'admin'
    };
    assert.strictEqual(hasPermission(adminUser, 'despesas_viagem'), true, 'Admin acessa Despesas de Viagem');
    assert.strictEqual(hasPermission(adminUser, 'rdv'), true, 'Admin acessa RDV');
  });

  it('4. Rotas e Componentes raiz devem ser estritamente separados em App.tsx', () => {
    const appCode = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');

    assert.ok(
      appCode.includes("const DespesasViagemModuleView = lazyRetry"),
      'App.tsx deve importar DespesasViagemModuleView'
    );
    assert.ok(
      appCode.includes("const RdvModuleView = lazyRetry"),
      'App.tsx deve importar RdvModuleView'
    );

    assert.ok(
      appCode.includes('path="/despesas-viagem" element={<ProtectedRoute requiredView="despesas_viagem"><DespesasViagemModuleView'),
      'Rota /despesas-viagem deve renderizar DespesasViagemModuleView'
    );

    assert.ok(
      appCode.includes('path="/rdv" element={<ProtectedRoute requiredView="rdv"><RdvModuleView'),
      'Rota /rdv deve renderizar RdvModuleView'
    );
  });

  it('5. Estrutura de arquivos e storage deve estar isolada', () => {
    // 5.1 Arquivos do módulo Despesas de Viagem em src/components/despesasViagem/
    assert.ok(
      fs.existsSync(path.resolve('src/components/despesasViagem/DespesasViagemModuleView.tsx')),
      'DespesasViagemModuleView.tsx deve existir em despesasViagem'
    );
    assert.ok(
      fs.existsSync(path.resolve('src/components/despesasViagem/services/storage.ts')),
      'storage.ts deve existir em despesasViagem'
    );

    // 5.2 Arquivos do módulo RDV em src/components/rdv/
    assert.ok(
      fs.existsSync(path.resolve('src/components/rdv/RdvModuleView.tsx')),
      'RdvModuleView.tsx deve existir em rdv'
    );
    assert.ok(
      fs.existsSync(path.resolve('src/components/rdv/services/rdvService.ts')),
      'rdvService.ts deve existir em rdv'
    );

    // 5.3 Storage keys de RDV devem estar definidas
    assert.strictEqual(STORAGE_KEY_RDV_RECORDS, 'talos_rdv_records_v1');
    assert.strictEqual(STORAGE_KEY_RDV_LOGS, 'talos_rdv_logs_v1');
  });
});
