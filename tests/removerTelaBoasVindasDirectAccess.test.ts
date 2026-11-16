import { describe, it } from 'node:test';
import assert from 'node:assert';
import { getDefaultRouteForUser, getDefaultViewForUser } from '../src/rbac';
import { AppUser } from '../src/types';

describe('Remoção da Tela de Boas-Vindas e Acesso Direto aos Módulos Homologados', () => {
  it('1. Portaria é direcionada imediatamente para o Checklist da Portaria', () => {
    const userPortaria: AppUser = {
      id: 'usr-p1',
      username: 'portaria',
      email: 'portaria@caprinexus.local',
      role: 'portaria',
      status: 'Ativo'
    };

    assert.strictEqual(getDefaultRouteForUser(userPortaria), '/patio_checklist_portaria');
    assert.strictEqual(getDefaultViewForUser(userPortaria), 'patio_checklist_portaria');
  });

  it('2. Balança é direcionada diretamente para Pátio e Logística', () => {
    const userBalanca: AppUser = {
      id: 'usr-b1',
      username: 'balanca',
      email: 'balanca@caprinexus.local',
      role: 'balanca',
      status: 'Ativo'
    };

    assert.strictEqual(getDefaultRouteForUser(userBalanca), '/patio_logistica');
    assert.strictEqual(getDefaultViewForUser(userBalanca), 'patio_logistica');
  });

  it('3. Armazém é direcionado diretamente para Movimentação e Armazenagem', () => {
    const userArmazem: AppUser = {
      id: 'usr-a1',
      username: 'armazem',
      email: 'armazem@caprinexus.local',
      role: 'armazem',
      status: 'Ativo'
    };

    assert.strictEqual(getDefaultRouteForUser(userArmazem), '/logistica_armazem');
    assert.strictEqual(getDefaultViewForUser(userArmazem), 'logistica_armazem');
  });

  it('4. Qualidade é direcionada diretamente para Pátio e Logística', () => {
    const userQualidade: AppUser = {
      id: 'usr-q1',
      username: 'qualidade',
      email: 'qualidade@caprinexus.local',
      role: 'qualidade',
      status: 'Ativo'
    };

    assert.strictEqual(getDefaultRouteForUser(userQualidade), '/patio_logistica');
    assert.strictEqual(getDefaultViewForUser(userQualidade), 'patio_logistica');
  });

  it('5. Logística é direcionada diretamente para Pátio e Logística', () => {
    const userLogistica: AppUser = {
      id: 'usr-l1',
      username: 'logistica',
      email: 'logistica@caprinexus.local',
      role: 'logistica',
      status: 'Ativo'
    };

    assert.strictEqual(getDefaultRouteForUser(userLogistica), '/patio_logistica');
    assert.strictEqual(getDefaultViewForUser(userLogistica), 'patio_logistica');
  });

  it('6. Manutenção é direcionada diretamente para Ordens de Serviço', () => {
    const userManutencao: AppUser = {
      id: 'usr-m1',
      username: 'manutencao',
      email: 'manutencao@caprinexus.local',
      role: 'manutencao',
      status: 'Ativo'
    };

    assert.strictEqual(getDefaultRouteForUser(userManutencao), '/ordens_servico');
    assert.strictEqual(getDefaultViewForUser(userManutencao), 'ordens_servico');
  });

  it('7. Administrador é direcionado diretamente para Usuários e Permissões', () => {
    const userAdmin: AppUser = {
      id: 'usr-adm-1',
      username: 'admin',
      email: 'admin@caprinexus.local',
      role: 'admin',
      status: 'Ativo'
    };

    assert.strictEqual(getDefaultRouteForUser(userAdmin), '/user_management');
    assert.strictEqual(getDefaultViewForUser(userAdmin), 'user_management');
  });

  it('8. Usuário customizado com apenas NC/AC é direcionado para NC e AC', () => {
    const userCustom: AppUser = {
      id: 'usr-ncac-only',
      username: 'operador.qualidade',
      email: 'operador@caprinexus.local',
      role: 'requester',
      status: 'Ativo',
      useCustomPermissions: true,
      allowedModules: ['nc_ac2']
    };

    assert.strictEqual(getDefaultRouteForUser(userCustom), '/nc_ac2');
    assert.strictEqual(getDefaultViewForUser(userCustom), 'nc_ac2');
  });
});
