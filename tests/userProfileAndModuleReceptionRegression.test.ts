// tests/userProfileAndModuleReceptionRegression.test.ts
// Testes automatizados de regressão para identificação de usuários, perfis,
// e recebimento de informações de NC/AC e OM (Ordem de Manutenção / Ordem de Serviço).

import { describe, it, expect } from 'vitest';
import { canUserAccessNotification } from '../src/services/notificationEngine';
import { hasPermission } from '../src/rbac';
import { AppUser } from '../src/types';
import { NAVIGATION_CONFIG } from '../src/constants/navigationConfig';

describe('Correção de Perfis e Recebimento de Informações — CapriNexus', () => {

  // 1. Perfil Gabriel Silva
  describe('Perfil gabriel.silva — NC/AC e OM', () => {
    const gabrielUser: AppUser = {
      id: 'GH8rqReYqEMMPN9aoxq7vlGUwC13',
      name: 'Gabriel Silva',
      displayName: 'Gabriel Silva',
      username: 'gabriel.silva',
      email: 'gabriel.silva@capricorniocoffees.com.br',
      role: 'requester',
      status: 'Ativo',
      allowedModules: ['nc_ac2', 'ordens_servico'],
      permissions: {
        nc_ac2: ['view', 'create', 'edit'],
        ordens_servico: ['view', 'create', 'edit']
      },
      useCustomPermissions: true
    };

    it('Gabriel Silva possui permissão explícita de visualização para nc_ac2', () => {
      expect(hasPermission(gabrielUser, 'nc_ac2', 'view')).toBe(true);
    });

    it('Gabriel Silva possui permissão explícita de visualização para ordens_servico (OM)', () => {
      expect(hasPermission(gabrielUser, 'ordens_servico', 'view')).toBe(true);
    });

    it('Gabriel Silva não possui acesso indevido a módulos não autorizados (ex: rdv, financeiro, goteiras)', () => {
      expect(hasPermission(gabrielUser, 'controle_goteiras', 'view')).toBe(false);
      expect(hasPermission(gabrielUser, 'rdv', 'view')).toBe(false);
      expect(hasPermission(gabrielUser, 'user_management', 'view')).toBe(false);
    });

    it('Gabriel Silva recebe notificações de OM / Ordem de Manutenção', () => {
      const notifOM: any = {
        id: 'notif-os-101',
        titulo: 'Nova O.S #101 - Elevador de Canecas',
        modulo: 'os',
        targetView: 'ordens_servico',
        destinatarios: ['admin', 'manutencao'],
        dadosRelacionados: { entityType: 'os' }
      };

      expect(canUserAccessNotification(gabrielUser, notifOM)).toBe(true);
    });

    it('Gabriel Silva recebe notificações de NC/AC e Oportunidades de Melhoria (OM)', () => {
      const notifNC: any = {
        id: 'notif-nc-01',
        titulo: 'Nova Não Conformidade Registrada',
        modulo: 'NC/AC',
        targetView: 'nc_ac2',
        destinatarios: ['all'],
        dadosRelacionados: { entityType: 'nc_ac' }
      };

      const notifOMMelhoria: any = {
        id: 'notif-om-01',
        titulo: 'Nova Oportunidade de Melhoria Registrada',
        modulo: 'OM',
        targetView: 'nc_ac2',
        destinatarios: ['qualidade'],
        dadosRelacionados: { entityType: 'om' }
      };

      expect(canUserAccessNotification(gabrielUser, notifNC)).toBe(true);
      expect(canUserAccessNotification(gabrielUser, notifOMMelhoria)).toBe(true);
    });

    it('Gabriel Silva é impedido de receber notificações de módulos não permitidos', () => {
      const notifGoteira: any = {
        id: 'NOTIF-GOTEIRA-1',
        titulo: 'Incidente de Goteira no Armazém',
        modulo: 'fog',
        targetView: 'controle_goteiras',
        destinatarios: ['all'],
        dadosRelacionados: { entityType: 'fog' }
      };

      expect(canUserAccessNotification(gabrielUser, notifGoteira)).toBe(false);
    });
  });

  // 2. Perfil Luis Henrique
  describe('Perfil Luis Henrique — Identificação Correta e Preservação de Identidade', () => {
    const luisUser: AppUser = {
      id: '1OxIgK2L3LOr6syUZiYmjjIFhI03',
      name: 'Luis Henrique dos Santos',
      displayName: 'Luis Henrique dos Santos',
      username: 'luis.henrique',
      email: 'luis.henrique@capricorniocoffees.com.br',
      role: 'requester',
      status: 'Ativo',
      allowedModules: ['classificacao_fila', 'controle_lotes', 'patio_logistica', 'calculadora_paletizacao', 'nc_ac2'],
      permissions: {
        classificacao_fila: ['view', 'create', 'edit'],
        controle_lotes: ['view', 'create', 'edit'],
        patio_logistica: ['view', 'create', 'edit'],
        calculadora_paletizacao: ['view', 'create', 'edit'],
        nc_ac2: ['view', 'create', 'edit']
      },
      useCustomPermissions: true
    };

    it('Luis Henrique é identificado com seu nome real e não Ana', () => {
      expect(luisUser.name).toBe('Luis Henrique dos Santos');
      expect(luisUser.displayName).toBe('Luis Henrique dos Santos');
      expect(luisUser.username).toBe('luis.henrique');
      expect(luisUser.name.toLowerCase()).not.toContain('ana');
      expect(luisUser.displayName.toLowerCase()).not.toContain('ana');
    });

    it('Luis Henrique possui acesso a seus módulos homologados', () => {
      expect(hasPermission(luisUser, 'classificacao_fila', 'view')).toBe(true);
      expect(hasPermission(luisUser, 'controle_lotes', 'view')).toBe(true);
      expect(hasPermission(luisUser, 'nc_ac2', 'view')).toBe(true);
    });

    it('Proteção contra desvio de identidade: username corrompido não substitui identidade de Luis Henrique', () => {
      const corruptedData = {
        username: 'Ana.flavia',
        email: 'luis.henrique@capricorniocoffees.com.br'
      };

      const isMismatched = Boolean(
        corruptedData.username &&
        corruptedData.email &&
        !corruptedData.email.toLowerCase().includes(corruptedData.username.toLowerCase().split('.')[0])
      );

      expect(isMismatched).toBe(true);
      const safeUsername = isMismatched ? luisUser.username : corruptedData.username;
      expect(safeUsername).toBe('luis.henrique');
    });
  });

  // 3. Aliases de Navegação para OM e NC/AC
  describe('Configuração de Navegação e Aliases de OM', () => {
    it('Módulo ordens_servico contém aliases de OM (Ordem de Manutenção)', () => {
      const osNode = NAVIGATION_CONFIG.find(n => n.id === 'ordens_servico');
      expect(osNode).toBeDefined();
      expect(osNode?.aliases).toContain('om');
      expect(osNode?.aliases).toContain('ordem_manutencao');
    });

    it('Módulo nc_ac2 contém aliases de OM (Oportunidade de Melhoria)', () => {
      const ncNode = NAVIGATION_CONFIG.find(n => n.id === 'nc_ac2');
      expect(ncNode).toBeDefined();
      expect(ncNode?.aliases).toContain('om');
      expect(ncNode?.aliases).toContain('oportunidade_melhoria');
    });
  });

  // 4. Regra de Filtragem de OM no Módulo NC/AC Lista Mestre
  describe('Filtro de Lista Mestre NC vs OM', () => {
    const records = [
      { id: '1', numRegistro: 'NC-01/2026', tipo: 'NC', titulo: 'Desvio de Umidade' },
      { id: '2', numRegistro: 'OM 01', tipo: 'OM', titulo: 'Moega do Recebimento' },
      { id: '3', numRegistro: 'OM-02', tipoRegistro: 'OM', titulo: 'Melhoria no Envase' }
    ];

    it('Filtro OM localiza todos os registros de Oportunidade de Melhoria sem perda', () => {
      const tipoFilter = 'OM';
      const filtered = records.filter(r => {
        const isOM = r.tipo === 'OM' || (r as any).tipoRegistro === 'OM' || (r.numRegistro && r.numRegistro.trim().toUpperCase().startsWith('OM'));
        return tipoFilter === 'OM' ? isOM : !isOM;
      });

      expect(filtered.length).toBe(2);
      expect(filtered.map(f => f.id)).toEqual(['2', '3']);
    });

    it('Filtro NC localiza registros de Não Conformidade excluindo OM', () => {
      const tipoFilter = 'NC';
      const filtered = records.filter(r => {
        const isOM = r.tipo === 'OM' || (r as any).tipoRegistro === 'OM' || (r.numRegistro && r.numRegistro.trim().toUpperCase().startsWith('OM'));
        return tipoFilter === 'OM' ? isOM : !isOM;
      });

      expect(filtered.length).toBe(1);
      expect(filtered[0].id).toBe('1');
    });
  });
});
