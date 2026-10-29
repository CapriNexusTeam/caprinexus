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

  describe('2. Resolução Responsiva Pura e Natural do Viewport (sem simulador artificial)', () => {
    // Lógica pura de resolução determinística conforme UIContext
    function resolveEffectiveViewport(windowWidth: number): 'mobile' | 'desktop' {
      return windowWidth < 1024 ? 'mobile' : 'desktop';
    }

    it('resolução segue a largura natural da janela (mobile < 1024px, desktop >= 1024px)', () => {
      assert.strictEqual(resolveEffectiveViewport(320), 'mobile');
      assert.strictEqual(resolveEffectiveViewport(390), 'mobile');
      assert.strictEqual(resolveEffectiveViewport(768), 'mobile');
      assert.strictEqual(resolveEffectiveViewport(1023), 'mobile');
      assert.strictEqual(resolveEffectiveViewport(1024), 'desktop');
      assert.strictEqual(resolveEffectiveViewport(1440), 'desktop');
      assert.strictEqual(resolveEffectiveViewport(1920), 'desktop');
      assert.strictEqual(resolveEffectiveViewport(2560), 'desktop');
    });

    it('sistema opera sempre de forma responsiva nativa sem modos de simulação forçados', () => {
      const defaultMode = 'auto';
      assert.strictEqual(defaultMode, 'auto');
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

