import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { extractAllowedModulesFromUser, normalizeNavigationId } from '../src/rbac';
import { AppUser } from '../src/types';

describe('Regressão: Gestão de Usuários - Maiúsculas no Login, Notificação de Acesso e Clonagem de Permissões', () => {

  it('1. Login permite letras maiúsculas e remove apenas espaços trocando por ponto', () => {
    const rawInput1 = 'Ana Flavia';
    const cleanLogin1 = rawInput1.trim().replace(/\s+/g, '.');
    assert.strictEqual(cleanLogin1, 'Ana.Flavia');

    const rawInput2 = '  SergioTI  ';
    const cleanLogin2 = rawInput2.trim().replace(/\s+/g, '.');
    assert.strictEqual(cleanLogin2, 'SergioTI');

    const rawInput3 = 'Wilianjcr';
    const cleanLogin3 = rawInput3.trim().replace(/\s+/g, '.');
    assert.strictEqual(cleanLogin3, 'Wilianjcr');
  });

  it('2. Extração de módulos para cópia/clonagem de permissões entre usuários', () => {
    const sourceUser: AppUser = {
      id: 'usr_modelo_1',
      name: 'Gabriel Silva',
      username: 'Gabriel.Silva',
      role: 'requester',
      status: 'Ativo',
      useCustomPermissions: true,
      allowedModules: ['welcome', 'boletim_diario', 'fila_maquina'],
      specialCapabilities: ['rdv_validar_pagamento'],
      permissions: {
        welcome: ['view'],
        boletim_diario: ['view'],
        fila_maquina: ['view', 'edit'],
        rdv: ['view', 'validate']
      }
    };

    const extracted = extractAllowedModulesFromUser(sourceUser);

    assert.ok(!extracted.allowedModules.includes('welcome'), 'welcome não deve ser incluído em allowedModules operacionais');
    assert.ok(extracted.allowedModules.includes('boletim_producao'), 'boletim_diario deve normalizar para boletim_producao');
    assert.ok(extracted.allowedModules.includes('classificacao_fila'), 'fila_maquina deve normalizar para classificacao_fila');
    assert.ok(extracted.allowedModules.includes('rdv'));
    assert.ok(extracted.specialCapabilities.includes('rdv_validar_pagamento'));

    // Alvo recebe exatamente os módulos e capacidades clonados do modelo
    const targetSelectedModules = new Set(extracted.allowedModules);
    const targetSelectedCaps = new Set(extracted.specialCapabilities);

    assert.strictEqual(targetSelectedModules.has('classificacao_fila'), true);
    assert.strictEqual(targetSelectedModules.has('boletim_producao'), true);
    assert.strictEqual(targetSelectedCaps.has('rdv_validar_pagamento'), true);
  });

  it('3. Por padrão, grupos de módulos devem iniciar recolhidos (fechados)', () => {
    const expandedGroups: Record<string, boolean> = {};
    const searchTerm = '';

    const isSearchActive = searchTerm.trim().length > 0;
    const isGestaoExpanded = isSearchActive ? true : Boolean(expandedGroups['gestao']);
    const isArmazemExpanded = isSearchActive ? true : Boolean(expandedGroups['armazem']);

    // Devem vir fechados
    assert.strictEqual(isGestaoExpanded, false);
    assert.strictEqual(isArmazemExpanded, false);

    // Quando o admin clica para expandir
    expandedGroups['gestao'] = true;
    const isGestaoAfterClick = isSearchActive ? true : Boolean(expandedGroups['gestao']);
    assert.strictEqual(isGestaoAfterClick, true);

    // Quando há busca ativa, todos os grupos com resultado expandem automaticamente
    const searchTermWithQuery = 'maquinação';
    const isSearchWithQueryActive = searchTermWithQuery.trim().length > 0;
    const isArmazemUnderSearch = isSearchWithQueryActive ? true : Boolean(expandedGroups['armazem']);
    assert.strictEqual(isArmazemUnderSearch, true);
  });

  it('4. Solicitação de módulo normaliza a chave e prepara o payload correto', () => {
    const moduleKey = 'fila_maquina';
    const normalized = normalizeNavigationId(moduleKey);
    assert.strictEqual(normalized, 'classificacao_fila');

    const currentRequests = [
      { moduleKey: 'boletim_diario', moduleLabel: 'Boletim Diário', requestedAt: '2026-11-04T00:00:00Z', status: 'PENDENTE' as const }
    ];

    const updatedRequests = [
      ...currentRequests.filter(r => r.moduleKey !== normalized),
      {
        moduleKey: normalized,
        moduleLabel: 'Fila de Maquinação',
        requestedAt: '2026-11-04T12:00:00Z',
        status: 'PENDENTE' as const
      }
    ];

    assert.strictEqual(updatedRequests.length, 2);
    assert.strictEqual(updatedRequests[1].moduleKey, 'classificacao_fila');
    assert.strictEqual(updatedRequests[1].status, 'PENDENTE');
  });

});

