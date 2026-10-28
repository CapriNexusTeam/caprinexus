import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { StorageService, DEFAULT_USER, ActiveUser } from '../src/components/despesasViagem/services/storage';
import { SYSTEM_MODULES } from '../src/rbac';

describe('Gestão → Despesas de Viagem: Cabeçalho Visual, Remoção de Ações Duplicadas e Integridade Funcional', () => {

  const rootDir = process.cwd();

  it('1. Asset do background deve existir, ser SVG vetorial leve e conter elementos de deslocamento aéreo', () => {
    const svgPath = path.join(rootDir, 'public', 'despesas_viagem_bg.svg');
    assert.ok(fs.existsSync(svgPath), 'O arquivo public/despesas_viagem_bg.svg deve existir');

    const stats = fs.statSync(svgPath);
    assert.ok(stats.size > 500, 'O SVG não deve estar vazio');
    assert.ok(stats.size < 20000, 'O SVG deve ser otimizado e leve (< 20 KB)');

    const svgContent = fs.readFileSync(svgPath, 'utf-8');
    assert.ok(svgContent.includes('<svg'), 'Deve ser um documento SVG válido');
    assert.ok(svgContent.includes('ORIGEM') || svgContent.includes('DESTINO'), 'Deve indicar fluxo de origem e destino');
    assert.ok(svgContent.includes('planeGlow') || svgContent.includes('rotate'), 'Deve conter representação vetorial de avião em rota');
    assert.ok(svgContent.includes('stroke-dasharray'), 'Deve conter rotas aéreas tracejadas');
    assert.ok(svgContent.includes('leftFade'), 'Deve conter camada de contraste escuro para legibilidade de títulos');
  });

  it('2. Cabeçalho (ModuleBanner) de DespesasViagemModuleView deve estar limpo e sem ações duplicadas', () => {
    const viewPath = path.join(rootDir, 'src', 'components', 'despesasViagem', 'DespesasViagemModuleView.tsx');
    assert.ok(fs.existsSync(viewPath), 'DespesasViagemModuleView.tsx deve existir');

    const content = fs.readFileSync(viewPath, 'utf-8');

    // 2.1 Identidade Visual e Background
    assert.ok(content.includes('backgroundImage="/despesas_viagem_bg.svg?v=1"'), 'Deve configurar o background oficial de deslocamento aéreo');
    assert.ok(content.includes('title="Despesas de Viagem"'), 'Título deve ser "Despesas de Viagem"');
    assert.ok(content.includes('icon={<Plane size={24} />}'), 'Ícone semântico oficial do cabeçalho deve ser Plane');
    assert.ok(content.includes('themeColor="rose"'), 'Cor temática homologada deve ser rose');

    // 2.2 Remoção dos botões duplicados do header
    // No ModuleBanner, a prop actions não deve conter os botões 'Nova Viagem', 'Escanear Nota' e o badge de Perfil
    const bannerBlockMatch = content.match(/<ModuleBanner[\s\S]*?\/>/);
    assert.ok(bannerBlockMatch, 'Deve conter a chamada do ModuleBanner');
    const bannerCode = bannerBlockMatch[0];

    assert.strictEqual(
      bannerCode.includes('<span>Nova Viagem</span>'),
      false,
      'O botão "Nova Viagem" NÃO deve mais existir dentro do ModuleBanner'
    );
    assert.strictEqual(
      bannerCode.includes('<span>Escanear Nota</span>'),
      false,
      'O botão "Escanear Nota" NÃO deve mais existir dentro do ModuleBanner'
    );
    assert.strictEqual(
      bannerCode.includes('Perfil:'),
      false,
      'O controle visual "Perfil: Administrador" NÃO deve mais existir dentro do ModuleBanner'
    );
  });

  it('3. Ações funcionais "Nova Viagem" e "Escanear Nota" devem existir nas áreas operacionais abaixo do cabeçalho', () => {
    // 3.1 DashboardView
    const dashPath = path.join(rootDir, 'src', 'components', 'despesasViagem', 'views', 'DashboardView.tsx');
    const dashContent = fs.readFileSync(dashPath, 'utf-8');
    assert.ok(dashContent.includes('onClick={onOpenNewRDV}'), 'Dashboard deve ter ação de Nova Viagem');
    assert.ok(dashContent.includes('<span>Nova Viagem</span>'), 'Dashboard deve ter botão de Nova Viagem');
    assert.ok(dashContent.includes('onClick={onOpenScanner}'), 'Dashboard deve ter ação de Escanear Nota');
    assert.ok(dashContent.includes('<span>Escanear Nota</span>'), 'Dashboard deve ter botão de Escanear Nota');

    // 3.2 RDVListView
    const listPath = path.join(rootDir, 'src', 'components', 'despesasViagem', 'views', 'RDVListView.tsx');
    const listContent = fs.readFileSync(listPath, 'utf-8');
    assert.ok(listContent.includes('onClick={onOpenNewRDV}'), 'RDVListView deve ter ação de Nova Viagem');
    assert.ok(listContent.includes('<span>Nova Viagem</span>'), 'RDVListView deve ter botão de Nova Viagem');

    // 3.3 AllExpensesView
    const expPath = path.join(rootDir, 'src', 'components', 'despesasViagem', 'views', 'AllExpensesView.tsx');
    const expContent = fs.readFileSync(expPath, 'utf-8');
    assert.ok(expContent.includes('onClick={onOpenScanner}'), 'AllExpensesView deve ter ação de Escanear Nota');
    assert.ok(expContent.includes('<span>Escanear Nota</span>'), 'AllExpensesView deve ter botão de Escanear Nota');
  });

  it('4. Nomenclatura oficial "DESPESAS DE VIAGEM" e separação de módulos no Menu e RBAC', () => {
    const sidebarPath = path.join(rootDir, 'src', 'components', 'Sidebar.tsx');
    const sidebarContent = fs.readFileSync(sidebarPath, 'utf-8');

    // Sidebar
    assert.ok(
      sidebarContent.includes("view: 'despesas_viagem'"),
      'Sidebar deve conter a view despesas_viagem'
    );
    assert.ok(
      sidebarContent.includes("label: 'DESPESAS DE VIAGEM'"),
      'Sidebar deve conter o label oficial DESPESAS DE VIAGEM'
    );

    // RBAC
    const mod = SYSTEM_MODULES.find(m => m.id === ('despesas_viagem' as any));
    assert.ok(mod, 'Módulo despesas_viagem deve existir no catálogo de módulos');
    assert.strictEqual(mod?.label, 'Despesas de Viagem', 'Rótulo no RBAC deve ser "Despesas de Viagem"');
    assert.strictEqual(mod?.category, 'Gestão', 'Categoria deve ser Gestão');

    const modRdv = SYSTEM_MODULES.find(m => m.id === ('rdv' as any));
    assert.ok(modRdv, 'Módulo rdv deve existir no catálogo de módulos');
    assert.strictEqual(modRdv?.category, 'Operações Manutenção', 'RDV deve pertencer a Operações Manutenção');
  });

  it('5. Permissões de Administração e RBAC do módulo devem permanecer intactas', () => {
    const adminUser: ActiveUser = {
      ...DEFAULT_USER,
      role: 'Administrador'
    };
    const travelerUser: ActiveUser = {
      ...DEFAULT_USER,
      role: 'Viajante',
      rdvAccess: { viajante: true, financeiro: false }
    };
    const financeUser: ActiveUser = {
      ...DEFAULT_USER,
      role: 'Financeiro',
      rdvAccess: { viajante: false, financeiro: true }
    };

    assert.strictEqual(StorageService.isAdminUser(adminUser), true, 'Administrador deve ser reconhecido');
    assert.strictEqual(StorageService.canCreateRDV(travelerUser), true, 'Viajante pode criar RDV');
    assert.strictEqual(StorageService.canManageExpenses(travelerUser), true, 'Viajante pode gerenciar despesas');
    assert.strictEqual(StorageService.canAuditRDV(financeUser), true, 'Financeiro pode auditar RDV');
    assert.strictEqual(StorageService.canAuditRDV(adminUser), true, 'Administrador pode auditar RDV');
  });

});
