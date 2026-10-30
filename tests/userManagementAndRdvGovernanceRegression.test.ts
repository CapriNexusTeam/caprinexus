// tests/userManagementAndRdvGovernanceRegression.test.ts
// Suíte de Testes de Regressão: Gestão de Usuários, Permissões e Governança do RDV

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { 
  normalizeModuleActions, 
  normalizeUserPermissions, 
  formatBrDate 
} from '../src/utils/permissionNormalizer';
import { 
  SYSTEM_MODULES, 
  ROLE_DEFAULT_PERMISSIONS, 
  ROLE_DISPLAY_NAMES,
  canValidateRdvPayment,
  canViewAllRdvs,
  isControladoria,
  isMasterAdmin, buildDynamicSidebarPermissionTree, registerDynamicSidebarItem, unregisterDynamicSidebarItem, togglePermissionTreeNode, getTreeNodePermissionState, getTreeNodeLeafCounts, hasSubTabPermission, hasModuleActionPermission, validateDirectAccess
} from '../src/rbac';
import { AppUser } from '../src/types';

describe('Suíte de Regressão — Usuários, Permissões e Governança do RDV', () => {

  describe('1. Normalização Resiliente de Permissões (Prevenção de TypeError)', () => {
    it('normalizeModuleActions deve tratar arrays válidos', () => {
      const actions = normalizeModuleActions(['view', 'create', 'edit']);
      assert.deepStrictEqual(actions, ['view', 'create', 'edit']);
    });

    it('normalizeModuleActions deve tratar strings únicas legadas', () => {
      assert.deepStrictEqual(normalizeModuleActions('view'), ['view']);
      assert.deepStrictEqual(normalizeModuleActions('  create  '), ['create']);
      assert.deepStrictEqual(normalizeModuleActions(''), []);
    });

    it('normalizeModuleActions deve tratar booleanos sem falhar', () => {
      assert.deepStrictEqual(normalizeModuleActions(true), ['view']);
      assert.deepStrictEqual(normalizeModuleActions(false), []);
    });

    it('normalizeModuleActions deve tratar objetos de flags (formato legado)', () => {
      const legacyObj = { view: true, create: false, validate: true };
      assert.deepStrictEqual(normalizeModuleActions(legacyObj), ['view', 'validate']);
    });

    it('normalizeModuleActions deve retornar array vazio para nulos ou indefinidos', () => {
      assert.deepStrictEqual(normalizeModuleActions(null), []);
      assert.deepStrictEqual(normalizeModuleActions(undefined), []);
      assert.deepStrictEqual(normalizeModuleActions(0), []);
    });

    it('normalizeUserPermissions deve sanitizar dados corrompidos do usuário auditor_ncac2_homologacao', () => {
      const rawUserPermissions: any = {
        nc_ac2: true, // booleano que causava TypeError: t.includes is not a function
        horas_extras: ['view', 'validate'],
        rdv: 'view', // string legada
        almoxarifado: { view: true, create: true, delete: false }, // objeto de flags
        despesas_viagem: null
      };

      const normalized = normalizeUserPermissions(rawUserPermissions);
      assert.ok(Array.isArray(normalized.nc_ac2));
      assert.deepStrictEqual(normalized.nc_ac2, ['view']);
      assert.deepStrictEqual(normalized.horas_extras, ['view', 'validate']);
      assert.deepStrictEqual(normalized.rdv, ['view']);
      assert.deepStrictEqual(normalized.almoxarifado, ['view', 'create']);
      assert.strictEqual(normalized.despesas_viagem, undefined);

      // Verificação crítica: chamar .includes() em cada módulo nunca lança TypeError
      Object.keys(normalized).forEach((mod) => {
        const perms = normalized[mod] || [];
        assert.doesNotThrow(() => {
          perms.includes('view');
          perms.includes('validate');
        });
      });
    });
  });

  describe('2. Formatação Segura de Datas Brasileiras (DD/MM/AAAA)', () => {
    it('deve formatar data ISO YYYY-MM-DD para DD/MM/AAAA', () => {
      assert.strictEqual(formatBrDate('2026-10-29'), '29/10/2026');
      assert.strictEqual(formatBrDate('2026-05-04T12:00:00Z'), '04/05/2026');
    });

    it('deve formatar objeto Date nativo', () => {
      const dt = new Date(2026, 9, 29, 12, 0, 0); // Outubro = mês 9 (0-indexed)
      assert.strictEqual(formatBrDate(dt), '29/10/2026');
    });

    it('deve formatar Timestamp Firestore (toMillis e seconds)', () => {
      const timestampWithToMillis = {
        toMillis: () => new Date('2026-10-29T12:00:00Z').getTime()
      };
      assert.strictEqual(formatBrDate(timestampWithToMillis), '29/10/2026');

      const timestampWithSeconds = {
        seconds: Math.floor(new Date('2026-10-29T12:00:00Z').getTime() / 1000)
      };
      assert.strictEqual(formatBrDate(timestampWithSeconds), '29/10/2026');
    });

    it('deve tratar e corrigir formato "Thu Oct 29" gerado por substring antiga', () => {
      const dateString = 'Thu Oct 29 2026 15:30:00 GMT-0300';
      const formatted = formatBrDate(dateString);
      assert.strictEqual(formatted, '29/10/2026');
      assert.ok(!formatted.includes('Thu'));
      assert.ok(!formatted.includes('Oct'));
    });

    it('deve retornar "Não informada" para valores nulos ou vazios', () => {
      assert.strictEqual(formatBrDate(null), 'Não informada');
      assert.strictEqual(formatBrDate(undefined), 'Não informada');
      assert.strictEqual(formatBrDate(''), 'Não informada');
    });
  });

  describe('3. Alinhamento das Categorias de Módulos com a Barra Lateral', () => {
    const OFFICIAL_CATEGORIES = new Set([
      'Gestão',
      'Operações Armazém',
      'Operações Classificação',
      'Operações Balança',
      'Operações Manutenção',
      'Administração'
    ]);

    it('todos os módulos devem pertencer a uma das 6 categorias oficiais da barra lateral', () => {
      SYSTEM_MODULES.forEach(mod => {
        assert.ok(
          OFFICIAL_CATEGORIES.has(mod.category as string),
          `Módulo "${mod.id}" possui categoria inválida ou desalinhada: "${mod.category}"`
        );
      });
    });

    it('módulos de Almoxarifado devem pertencer estritamente a Operações Manutenção', () => {
      const almoxModules = SYSTEM_MODULES.filter(m => m.id.startsWith('almoxarifado'));
      assert.strictEqual(almoxModules.length, 4); // geral, armazem, embalagem, administrativo
      almoxModules.forEach(m => {
        assert.strictEqual(m.category, 'Operações Manutenção');
      });
    });

    it('RDV deve pertencer estritamente a Operações Manutenção', () => {
      const rdvMod = SYSTEM_MODULES.find(m => m.id === 'rdv');
      assert.ok(rdvMod);
      assert.strictEqual(rdvMod?.category, 'Operações Manutenção');
    });

    it('Despesas de Viagem deve pertencer estritamente a Gestão', () => {
      const despMod = SYSTEM_MODULES.find(m => m.id === 'despesas_viagem');
      assert.ok(despMod);
      assert.strictEqual(despMod?.category, 'Gestão');
    });
  });

  describe('4. Governança e Segregação do RDV (Relatório de Viagem)', () => {
    it('colaborador comum não pode validar pagamentos de RDV', () => {
      const colabUser: Partial<AppUser> = {
        id: 'u-colab',
        username: 'colaborador.comum',
        role: 'requester',
        permissions: {
          rdv: ['view', 'create']
        }
      };
      assert.strictEqual(canValidateRdvPayment(colabUser as AppUser), false);
    });

    it('colaborador comum não pode visualizar todos os RDVs (escopo estrito aos próprios)', () => {
      const colabUser: Partial<AppUser> = {
        id: 'u-colab',
        username: 'colaborador.comum',
        role: 'requester',
        permissions: {
          rdv: ['view', 'create']
        }
      };
      assert.strictEqual(canViewAllRdvs(colabUser as AppUser), false);
    });

    it('Controladoria (role control) pode visualizar todos os RDVs e validar pagamentos', () => {
      const controlUser: Partial<AppUser> = {
        id: 'u-ctrl',
        username: 'analista.controladoria',
        role: 'control',
        permissions: {}
      };
      assert.strictEqual(isControladoria(controlUser as AppUser), true);
      assert.strictEqual(canViewAllRdvs(controlUser as AppUser), true);
      assert.strictEqual(canValidateRdvPayment(controlUser as AppUser), true);
    });

    it('usuário com ação validate concedida em permissions.rdv pode validar pagamentos', () => {
      const userWithValidate: Partial<AppUser> = {
        id: 'u-val',
        username: 'auditor.financeiro',
        role: 'requester',
        permissions: {
          rdv: ['view', 'validate']
        }
      };
      assert.strictEqual(canValidateRdvPayment(userWithValidate as AppUser), true);
    });

    it('Master Admin possui autorização irrestrita de RDV', () => {
      const masterUser: Partial<AppUser> = {
        id: 'master_wilian_admin',
        username: 'wilianjcr',
        email: 'wilian@capricorniocoffees.com.br',
        role: 'admin',
        isMaster: true
      };
      assert.strictEqual(isMasterAdmin(masterUser), true);
      assert.strictEqual(canViewAllRdvs(masterUser as AppUser), true);
      assert.strictEqual(canValidateRdvPayment(masterUser as AppUser), true);
    });
  });

  describe('5. Isolamento na Clonagem de Permissões de Usuário Modelo', () => {
    it('clonagem de permissões deve copiar estritamente a matriz sem alterar dados pessoais', () => {
      const templateUser: Partial<AppUser> = {
        id: 'template-id',
        username: 'usuario.modelo',
        email: 'modelo@capricorniocoffees.com.br',
        cargo: 'Encarregado',
        department: 'Armazém',
        collaboratorId: 'colab-99',
        permissions: {
          boletim_producao: ['view', 'create'],
          almoxarifado: ['view']
        }
      };

      const targetUser: Partial<AppUser> = {
        id: 'target-id',
        username: 'novo.colaborador',
        email: 'novo@capricorniocoffees.com.br',
        cargo: 'Operador',
        department: 'Classificação',
        collaboratorId: 'colab-10',
        permissions: {}
      };

      // Simulação da clonagem realizada pelo UserEditModal
      const clonedPermissions = normalizeUserPermissions(templateUser.permissions);
      targetUser.permissions = clonedPermissions;

      // Permissões foram copiadas com sucesso
      assert.deepStrictEqual(targetUser.permissions, {
        boletim_producao: ['view', 'create'],
        almoxarifado: ['view']
      });

      // Identidade e vínculos cadastrais originais foram 100% preservados
      assert.strictEqual(targetUser.id, 'target-id');
      assert.strictEqual(targetUser.username, 'novo.colaborador');
      assert.strictEqual(targetUser.email, 'novo@capricorniocoffees.com.br');
      assert.strictEqual(targetUser.cargo, 'Operador');
      assert.strictEqual(targetUser.department, 'Classificação');
      assert.strictEqual(targetUser.collaboratorId, 'colab-10');
    });
  });

  describe('6. Árvore Dinâmica de Permissões Baseada no Menu Lateral (Abas, Subabas e Sub-subabas)', () => {
    it('deve descobrir automaticamente novas abas e subabas multinível adicionadas ao menu lateral (ex.: Controle de Roda de Pneu -> Pneus -> Pneu 1, 2, 3)', () => {
      registerDynamicSidebarItem({
        view: 'controle_roda_pneu',
        label: 'Controle de Roda de Pneu',
        group: 'manutencao',
        description: 'Gestão e rastreabilidade de rodízio de pneus',
        subItems: [
          {
            id: 'pneus',
            label: 'Pneus',
            description: 'Controle individual por posição de pneu',
            subItems: [
              { id: 'pneu_1', label: 'Pneu 1', description: 'Dianteiro Esquerdo' },
              { id: 'pneu_2', label: 'Pneu 2', description: 'Dianteiro Direito' },
              { id: 'pneu_3', label: 'Pneu 3', description: 'Traseiro' }
            ]
          }
        ]
      });

      try {
        const tree = buildDynamicSidebarPermissionTree();
        const rodaPneuNode = tree.find(n => n.moduleId === 'controle_roda_pneu');
        assert.ok(rodaPneuNode, 'A nova aba Controle de Roda de Pneu deve aparecer automaticamente na árvore de permissões');
        assert.strictEqual(rodaPneuNode!.label, 'Controle de Roda de Pneu');
        assert.strictEqual(rodaPneuNode!.children!.length, 1);

        const pneusNode = rodaPneuNode!.children![0];
        assert.strictEqual(pneusNode.label, 'Pneus');
        assert.strictEqual(pneusNode.children!.length, 3);

        const [pneu1Node, pneu2Node, pneu3Node] = pneusNode.children!;
        assert.strictEqual(pneu1Node.label, 'Pneu 1');
        assert.strictEqual(pneu2Node.label, 'Pneu 2');
        assert.strictEqual(pneu3Node.label, 'Pneu 3');

        // 1. Estado inicial: sem permissões (NONE)
        let perms: Record<string, any> = {};
        assert.strictEqual(getTreeNodePermissionState(perms, rodaPneuNode!, rodaPneuNode!), 'NONE');
        assert.deepStrictEqual(getTreeNodeLeafCounts(perms, rodaPneuNode!, rodaPneuNode!), { enabled: 0, total: 3 });

        // 2. Liberar todo o módulo Controle de Roda de Pneu -> ativa Pneus, Pneu 1, Pneu 2 e Pneu 3
        perms = togglePermissionTreeNode(perms, rodaPneuNode!, rodaPneuNode!);
        assert.strictEqual(getTreeNodePermissionState(perms, rodaPneuNode!, rodaPneuNode!), 'FULL');
        assert.strictEqual(getTreeNodePermissionState(perms, pneusNode, rodaPneuNode!), 'FULL');
        assert.strictEqual(getTreeNodePermissionState(perms, pneu1Node, rodaPneuNode!), 'FULL');
        assert.strictEqual(getTreeNodePermissionState(perms, pneu2Node, rodaPneuNode!), 'FULL');
        assert.strictEqual(getTreeNodePermissionState(perms, pneu3Node, rodaPneuNode!), 'FULL');
        assert.deepStrictEqual(getTreeNodeLeafCounts(perms, rodaPneuNode!, rodaPneuNode!), { enabled: 3, total: 3 });

        // 3. Desativar todo o módulo Controle de Roda de Pneu -> bloqueia Pneus, Pneu 1, Pneu 2 e Pneu 3
        perms = togglePermissionTreeNode(perms, rodaPneuNode!, rodaPneuNode!);
        assert.strictEqual(getTreeNodePermissionState(perms, rodaPneuNode!, rodaPneuNode!), 'NONE');
        assert.strictEqual(getTreeNodePermissionState(perms, pneusNode, rodaPneuNode!), 'NONE');
        assert.strictEqual(getTreeNodePermissionState(perms, pneu1Node, rodaPneuNode!), 'NONE');
        assert.strictEqual(getTreeNodePermissionState(perms, pneu2Node, rodaPneuNode!), 'NONE');
        assert.strictEqual(getTreeNodePermissionState(perms, pneu3Node, rodaPneuNode!), 'NONE');

        // 4. Liberar somente o Pneu 1 -> Permissão Parcial (1/3) no grupo Pneus e na aba Controle de Roda de Pneu
        perms = togglePermissionTreeNode(perms, pneu1Node, rodaPneuNode!);
        assert.strictEqual(getTreeNodePermissionState(perms, pneu1Node, rodaPneuNode!), 'FULL');
        assert.strictEqual(getTreeNodePermissionState(perms, pneu2Node, rodaPneuNode!), 'NONE');
        assert.strictEqual(getTreeNodePermissionState(perms, pneu3Node, rodaPneuNode!), 'NONE');
        assert.strictEqual(getTreeNodePermissionState(perms, pneusNode, rodaPneuNode!), 'PARTIAL');
        assert.strictEqual(getTreeNodePermissionState(perms, rodaPneuNode!, rodaPneuNode!), 'PARTIAL');
        assert.deepStrictEqual(getTreeNodeLeafCounts(perms, rodaPneuNode!, rodaPneuNode!), { enabled: 1, total: 3 });

        const userPneu1: Partial<AppUser> = {
          id: 'u-pneu-1',
          username: 'operador.pneu1',
          role: 'requester',
          permissions: perms as any
        };
        assert.strictEqual(validateDirectAccess(userPneu1 as AppUser, 'controle_roda_pneu' as any).allowed, true);
        assert.strictEqual(hasSubTabPermission(userPneu1 as AppUser, 'controle_roda_pneu', 'pneu_1'), true);
        assert.strictEqual(hasSubTabPermission(userPneu1 as AppUser, 'controle_roda_pneu', 'pneus:pneu_1'), true);
        assert.strictEqual(hasSubTabPermission(userPneu1 as AppUser, 'controle_roda_pneu', 'pneu_2'), false);
        assert.strictEqual(hasSubTabPermission(userPneu1 as AppUser, 'controle_roda_pneu', 'pneu_3'), false);

        // 5. Liberar combinação Pneu 1 + Pneu 3 -> Permissão Parcial (2/3)
        perms = togglePermissionTreeNode(perms, pneu3Node, rodaPneuNode!);
        assert.strictEqual(getTreeNodePermissionState(perms, pneu1Node, rodaPneuNode!), 'FULL');
        assert.strictEqual(getTreeNodePermissionState(perms, pneu2Node, rodaPneuNode!), 'NONE');
        assert.strictEqual(getTreeNodePermissionState(perms, pneu3Node, rodaPneuNode!), 'FULL');
        assert.strictEqual(getTreeNodePermissionState(perms, rodaPneuNode!, rodaPneuNode!), 'PARTIAL');
        assert.deepStrictEqual(getTreeNodeLeafCounts(perms, rodaPneuNode!, rodaPneuNode!), { enabled: 2, total: 3 });

        // 6. Liberar Pneu 2 restante (e todas as ações do módulo) -> passa para 3/3 folhas ativas e FULL no grupo Pneus
        perms = togglePermissionTreeNode(perms, pneu2Node, rodaPneuNode!);
        assert.strictEqual(getTreeNodePermissionState(perms, pneusNode, rodaPneuNode!), 'FULL');
        assert.deepStrictEqual(getTreeNodeLeafCounts(perms, rodaPneuNode!, rodaPneuNode!), { enabled: 3, total: 3 });
      } finally {
        unregisterDynamicSidebarItem('controle_roda_pneu');
      }
    });

    it('deve preservar compatibilidade retroativa com usuários existentes e validar acesso direto por URL/subaba', () => {
      const legacyUser: Partial<AppUser> = {
        id: 'u-legacy',
        username: 'colaborador.antigo',
        role: 'requester',
        permissions: {
          despesas_viagem: ['view', 'create']
        }
      };

      // Usuário antigo com despesas_viagem liberado sem chaves :subtab: mantém acesso a todas as subabas do módulo
      assert.strictEqual(validateDirectAccess(legacyUser as AppUser, 'despesas_viagem').allowed, true);
      assert.strictEqual(hasSubTabPermission(legacyUser as AppUser, 'despesas_viagem', 'dashboard'), true);
      assert.strictEqual(hasSubTabPermission(legacyUser as AppUser, 'despesas_viagem', 'expenses'), true);
      assert.strictEqual(hasModuleActionPermission(legacyUser as AppUser, 'despesas_viagem', 'create'), true);
      assert.strictEqual(hasModuleActionPermission(legacyUser as AppUser, 'despesas_viagem', 'delete'), false);

      // Módulos não concedidos são bloqueados no menu e no acesso direto
      const blockedAccess = validateDirectAccess(legacyUser as AppUser, 'user_management');
      assert.strictEqual(blockedAccess.allowed, false);
    });
  });

});

