import { describe, it, expect } from 'vitest';
import {
  canAccessLimpezaLinha,
  canUserApproveEtapa8Limpeza,
  convertAllowedModulesToPermissions,
  effectiveAccess,
  extractAllowedModulesFromUser,
  hasExplicitSubTabConfig,
  hasPermission,
  hasSubTabPermission
} from '../src/rbac';
import { ChecklistLimpezaService } from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaService';
import type { AppUser } from '../src/types';

describe('RBAC — Persistência Global de Remoção de Módulos e Acesso à Limpeza da Linha (Wesley / wcosta)', () => {
  it('1. Wesley (wcosta) com logistica_armazem + aprovador_etapa8_limpeza acessa Limpeza da Linha e todas as subabas do módulo', () => {
    const allowedModules = ['projects', 'classificacao_fila', 'controle_goteiras', 'nc_ac2', 'fog', 'logistica_armazem'];
    const specialCapabilities = ['aprovador_etapa8_limpeza', 'aprovador_nc_critica', 'nc_master_edit'];

    // Simula tanto o formato novo quanto o formato legado com :subtab: gravado anteriormente no Turso
    const legacyPoisonedPerms = {
      ...convertAllowedModulesToPermissions(allowedModules, specialCapabilities),
      'logistica_armazem:subtab:limpeza_linha:aprovador_etapa8_limpeza': ['view' as any]
    };

    const wcosta: AppUser = {
      id: 'oZRlyVbVHCViuHZO6WtiNz1wnJE2',
      username: 'wcosta',
      name: 'Wesley Costa',
      email: 'wesley.costa@capricorniocoffees.com.br',
      role: 'requester',
      status: 'Ativo',
      useCustomPermissions: true,
      allowedModules,
      specialCapabilities,
      permissions: legacyPoisonedPerms
    };

    expect(hasExplicitSubTabConfig(wcosta.permissions, 'logistica_armazem')).toBe(false);
    expect(hasPermission(wcosta, 'logistica_armazem')).toBe(true);
    expect(hasSubTabPermission(wcosta, 'logistica_armazem', 'limpeza_linha')).toBe(true);
    expect(hasSubTabPermission(wcosta, 'logistica_armazem', 'dashboard')).toBe(true);
    expect(canAccessLimpezaLinha(wcosta)).toBe(true);
    expect(ChecklistLimpezaService.canUserAccessChecklistModule(wcosta)).toBe(true);
    expect(canUserApproveEtapa8Limpeza(wcosta)).toBe(true);
  });

  it('2. Remover módulo de usuário (mesmo com capacidades ou permissions/rdvAccess anteriores) não ressuscita o módulo', () => {
    const updatedAllowed = ['projects', 'nc_ac2'];
    const updatedCaps = ['nc_master_edit'];
    const perms = convertAllowedModulesToPermissions(updatedAllowed, updatedCaps);

    expect(perms['logistica_armazem']).toBeUndefined();
    expect(perms['despesas_viagem']).toBeUndefined();
    expect(perms['rdv']).toBeUndefined();

    // Mesmo que o objeto antigo em memória ainda carregasse rdvAccess.financeiro ou chaves legadas em permissions
    const userAfterRemoval: AppUser = {
      id: 'usr_test_remove_1',
      username: 'operador.teste',
      name: 'Operador Teste',
      email: 'operador.teste@caprinexus.local',
      role: 'requester',
      status: 'Ativo',
      useCustomPermissions: true,
      allowedModules: updatedAllowed,
      specialCapabilities: updatedCaps,
      rdvAccess: { viajante: false, financeiro: true },
      permissions: {
        ...perms,
        logistica_armazem: ['view'],
        rdv: ['view']
      }
    };

    const extracted = extractAllowedModulesFromUser(userAfterRemoval);
    const access = effectiveAccess(userAfterRemoval);

    expect(extracted.allowedModules.sort()).toEqual(['nc_ac2', 'projects']);
    expect(access.allowedModules.sort()).toEqual(['nc_ac2', 'projects']);
    expect(access.hasAccess('logistica_armazem')).toBe(false);
    expect(access.hasAccess('rdv')).toBe(false);
    expect(ChecklistLimpezaService.canUserAccessChecklistModule(userAfterRemoval)).toBe(false);
  });

  it('3. Admin Master (developments) mantém acesso irrestrito a todos os módulos e Limpeza da Linha', () => {
    const masterUser: AppUser = {
      id: 'master_developments_admin',
      username: 'developments',
      name: 'Developments Master',
      email: 'developments@capricorniocoffees.com.br',
      role: 'admin',
      isMaster: true,
      status: 'Ativo'
    };

    expect(canAccessLimpezaLinha(masterUser)).toBe(true);
    expect(ChecklistLimpezaService.canUserAccessChecklistModule(masterUser)).toBe(true);
    expect(canUserApproveEtapa8Limpeza(masterUser)).toBe(true);
  });
});
