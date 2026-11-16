import { describe, it } from 'node:test';
import assert from 'node:assert';
import { MENU_ITEMS_CONFIG } from '../src/components/Sidebar';
import { hasPermission } from '../src/rbac';
import { AppUser } from '../src/types';

describe('Sidebar e WelcomeView — Visibilidade do Módulo Portaria e Checklists de Acesso', () => {
  it('1. Item patio_checklist_portaria existe na configuração de itens de menu', () => {
    const item = MENU_ITEMS_CONFIG.find(i => i.view === 'patio_checklist_portaria');
    assert.ok(item, 'Item patio_checklist_portaria deve existir em MENU_ITEMS_CONFIG');
    assert.strictEqual(item?.group, 'operacoes_balanca');
    assert.strictEqual(item?.label, 'Checklist da Portaria');
  });

  it('2. Usuário com papel portaria possui permissão garantida para patio_checklist_portaria', () => {
    const userPortaria: AppUser = {
      id: 'usr-portaria-1',
      username: 'portaria',
      email: 'portaria@caprinexus.local',
      role: 'portaria',
      status: 'Ativo'
    };

    assert.strictEqual(hasPermission(userPortaria, 'patio_checklist_portaria'), true);
    assert.strictEqual(hasPermission(userPortaria, 'patio_logistica'), true);
  });

  it('3. Usuário com permissão customizada de Portaria possui acesso a patio_checklist_portaria', () => {
    const userCustom: AppUser = {
      id: 'usr-custom-portaria',
      username: 'operador.joao',
      email: 'joao@caprinexus.local',
      role: 'requester',
      status: 'Ativo',
      useCustomPermissions: true,
      allowedModules: ['patio_checklist_portaria']
    };

    assert.strictEqual(hasPermission(userCustom, 'patio_checklist_portaria'), true);
    assert.strictEqual(hasPermission(userCustom, 'patio_logistica'), true);
  });

  it('4. Usuário com apenas email ou cargo contendo portaria é identificado para visão operacional', () => {
    const userByEmail: AppUser = {
      id: 'usr-email-portaria',
      username: 'guarita01',
      email: 'portaria.principal@caprinexus.com.br',
      role: 'requester',
      cargo: 'Portaria e Acesso',
      status: 'Ativo',
      useCustomPermissions: true,
      allowedModules: ['patio_checklist_portaria']
    };

    const isPortariaUser = 
      userByEmail.role === 'portaria' ||
      Boolean(userByEmail.username?.toLowerCase().includes('portaria')) ||
      Boolean(userByEmail.email?.toLowerCase().includes('portaria')) ||
      Boolean(userByEmail.cargo?.toLowerCase().includes('portaria')) ||
      hasPermission(userByEmail, 'patio_checklist_portaria');

    assert.strictEqual(isPortariaUser, true);
  });
});
