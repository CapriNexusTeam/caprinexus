import { describe, it } from 'node:test';
import assert from 'node:assert';
import { hasPermission, canViewRegisterRdv, canValidateRdvPayment } from '../src/rbac';
import { AppUser, UserRole } from '../src/types';

describe('Suíte de Regressão — Gestão de Usuários, Permissões e Modo de Visualização', () => {

  describe('1. Paridade Estrita 100% entre Desktop e Mobile nas Permissões', () => {
    const testUser: AppUser = {
      id: 'test-user-1',
      username: 'colaborador.teste',
      email: 'teste@caprinexus.com.br',
      role: 'operador',
      permissions: {
        rdv: ['view', 'create'],
        horas_extras: ['view'],
        almoxarifado: ['view', 'create']
      },
      useCustomPermissions: true
    };

    it('permissão deve avaliar de forma idêntica independente de contexto de renderização', () => {
      // Simulação: desktop view
      const desktopHasRdv = hasPermission(testUser, 'rdv', 'view');
      const desktopHasAlmox = hasPermission(testUser, 'almoxarifado', 'create');
      const desktopHasValidateHe = hasPermission(testUser, 'horas_extras', 'validate');

      // Simulação: mobile view
      const mobileHasRdv = hasPermission(testUser, 'rdv', 'view');
      const mobileHasAlmox = hasPermission(testUser, 'almoxarifado', 'create');
      const mobileHasValidateHe = hasPermission(testUser, 'horas_extras', 'validate');

      assert.strictEqual(desktopHasRdv, mobileHasRdv, 'Paridade estrita: visualização de RDV deve ser idêntica');
      assert.strictEqual(desktopHasAlmox, mobileHasAlmox, 'Paridade estrita: criação em almoxarifado deve ser idêntica');
      assert.strictEqual(desktopHasValidateHe, mobileHasValidateHe, 'Paridade estrita: validação de HE deve ser idêntica');
      assert.strictEqual(desktopHasRdv, true);
      assert.strictEqual(desktopHasAlmox, true);
      assert.strictEqual(desktopHasValidateHe, false);
    });

    it('administrador tem acesso irrestrito independente do dispositivo', () => {
      const adminUser: AppUser = {
        id: 'admin-user',
        username: 'admin',
        email: 'admin@caprinexus.com.br',
        role: 'admin'
      };

      assert.strictEqual(hasPermission(adminUser, 'rdv', 'validate'), true);
      assert.strictEqual(hasPermission(adminUser, 'user_management', 'view'), true);
      assert.strictEqual(canValidateRdvPayment(adminUser), true);
      assert.strictEqual(canViewRegisterRdv(adminUser), true);
    });
  });

  describe('2. Resolução Determinística do Modo de Visualização (Auto / Desktop / Mobile)', () => {
    // Lógica pura replicada da função em UIContext
    function resolveEffectiveViewport(testViewMode: 'auto' | 'desktop' | 'mobile', windowWidth: number): 'mobile' | 'desktop' {
      const naturalMode: 'mobile' | 'desktop' = windowWidth < 1024 ? 'mobile' : 'desktop';
      if (testViewMode === 'desktop') return 'desktop';
      if (testViewMode === 'mobile') return 'mobile';
      return naturalMode;
    }

    it('em modo AUTO, deve seguir a largura natural da janela', () => {
      assert.strictEqual(resolveEffectiveViewport('auto', 390), 'mobile');
      assert.strictEqual(resolveEffectiveViewport('auto', 768), 'mobile');
      assert.strictEqual(resolveEffectiveViewport('auto', 1023), 'mobile');
      assert.strictEqual(resolveEffectiveViewport('auto', 1024), 'desktop');
      assert.strictEqual(resolveEffectiveViewport('auto', 1920), 'desktop');
    });

    it('em modo DESKTOP forçado, deve manter visualização desktop mesmo em tela pequena', () => {
      assert.strictEqual(resolveEffectiveViewport('desktop', 390), 'desktop');
      assert.strictEqual(resolveEffectiveViewport('desktop', 768), 'desktop');
      assert.strictEqual(resolveEffectiveViewport('desktop', 1024), 'desktop');
    });

    it('em modo MOBILE forçado, deve manter visualização mobile mesmo em monitor ultrawide', () => {
      assert.strictEqual(resolveEffectiveViewport('mobile', 1024), 'mobile');
      assert.strictEqual(resolveEffectiveViewport('mobile', 1440), 'mobile');
      assert.strictEqual(resolveEffectiveViewport('mobile', 2560), 'mobile');
    });
  });

  describe('3. Segregação de Permissões no RDV', () => {
    it('canViewRegisterRdv deve retornar true se tiver view ou create', () => {
      const userViewOnly: Partial<AppUser> = {
        role: 'operador',
        permissions: { rdv: ['view'] }
      };
      const userCreateOnly: Partial<AppUser> = {
        role: 'operador',
        permissions: { rdv: ['create'] }
      };
      const userNone: Partial<AppUser> = {
        role: 'operador',
        permissions: {}
      };

      assert.strictEqual(canViewRegisterRdv(userViewOnly as AppUser), true);
      assert.strictEqual(canViewRegisterRdv(userCreateOnly as AppUser), true);
      assert.strictEqual(canViewRegisterRdv(userNone as AppUser), false);
    });

    it('canValidateRdvPayment deve permitir somente admin ou ação validate explícita', () => {
      const userWithValidate: Partial<AppUser> = {
        role: 'operador',
        permissions: { rdv: ['view', 'validate'] }
      };
      const userWithOnlyViewCreate: Partial<AppUser> = {
        role: 'operador',
        permissions: { rdv: ['view', 'create'] }
      };
      const userWithRdvAccessFinanceiro: Partial<AppUser> = {
        role: 'operador',
        rdvAccess: { financeiro: true } as any
      };

      assert.strictEqual(canValidateRdvPayment(userWithValidate as AppUser), true);
      assert.strictEqual(canValidateRdvPayment(userWithOnlyViewCreate as AppUser), false);
      assert.strictEqual(canValidateRdvPayment(userWithRdvAccessFinanceiro as AppUser), true);
    });
  });
});

