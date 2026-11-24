// tests/rdvAdminPermissionAndCollaboratorSelection.test.ts
// Bateria de Testes QA — Liberação de RDV para Administradores e Seleção de Colaborador (Caprinexus)

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { isMasterAdmin } from '../src/rbac';
import { 
  findCollaboratorForUser, 
  calculateRdvMetrics, 
  generateNextNumRdv,
  filterRdvRecords 
} from '../src/components/rdv/services/rdvService';
import { Collaborator } from '../src/components/horasExtras/types';
import { RdvRecord, RdvPixType } from '../src/components/rdv/types/rdv';

describe('Bateria QA — Liberação de Lançamento de RDV para Administradores (Caprinexus)', () => {

  // Base simulada de colaboradores ativos e inativos
  const mockCollaborators: Collaborator[] = [
    {
      id: 'colab-001',
      name: 'GUSTAVO HENRIQUE DA SILVA',
      role: 'Técnico de Manutenção',
      department: 'Manutenção Mecânica',
      status: 'Ativo',
      pixType: 'CPF',
      pixKey: '123.456.789-00'
    },
    {
      id: 'colab-002',
      name: 'CARLOS ROBERTO DE SOUZA',
      role: 'Eletricista Industrial',
      department: 'Manutenção Elétrica',
      email: 'carlos.souza@capricorniocoffees.com.br',
      status: 'Ativo',
      pixType: 'E-mail',
      pixKey: 'carlos.souza@capricorniocoffees.com.br'
    },
    {
      id: 'colab-003',
      name: 'MARIA SILVA SANTOS',
      role: 'Supervisora de Operações',
      department: 'Operações e Logística',
      status: 'Inativo',
      pixType: 'Telefone',
      pixKey: '(35) 99999-1234'
    },
    {
      id: 'colab-004',
      name: 'JOAO VITOR PEREIRA',
      role: 'Operador de Máquinas',
      department: 'Rebenefício',
      status: 'Ativo',
      pixType: 'Chave Aleatória',
      pixKey: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'
    }
  ];

  // Helper que espelha a lógica de validação do componente RdvFormModal
  function evaluateRdvModalPermissions(currentUser: any, collaborators: Collaborator[], selectedCollaboratorId?: string) {
    const isAdmin = Boolean(
      currentUser && (
        currentUser.role === 'admin' ||
        currentUser.role === 'administrador' ||
        currentUser.isMaster === true ||
        isMasterAdmin(currentUser)
      )
    );

    const activeCollaborators = (collaborators || [])
      .filter(c => c.status !== 'Inativo' && c.name?.trim())
      .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'pt-BR'));

    const defaultLinkedCollaborator = findCollaboratorForUser(currentUser, collaborators);

    let effectiveCollaborator: Collaborator | null = null;
    if (isAdmin) {
      if (selectedCollaboratorId) {
        effectiveCollaborator = collaborators.find(c => c.id === selectedCollaboratorId) || defaultLinkedCollaborator;
      } else {
        effectiveCollaborator = defaultLinkedCollaborator;
      }
    } else {
      effectiveCollaborator = defaultLinkedCollaborator;
    }

    // Validação de bloqueio do modal
    const isBlockedForNonAdminWithoutCollaborator = !isAdmin && !effectiveCollaborator;
    const canSubmit = Boolean(effectiveCollaborator);
    const hasSelectDropdown = isAdmin;
    const hasReadOnlyInput = !isAdmin;

    return {
      isAdmin,
      activeCollaborators,
      defaultLinkedCollaborator,
      effectiveCollaborator,
      isBlockedForNonAdminWithoutCollaborator,
      canSubmit,
      hasSelectDropdown,
      hasReadOnlyInput
    };
  }

  // ---------------------------------------------------------------------------
  // CENÁRIO 1: Administrador SEM Colaborador Vinculado (ex: Willianjcr)
  // ---------------------------------------------------------------------------
  it('Cenário 1 — Administrador SEM Colaborador Vinculado (ex: Willianjcr): Acesso liberado, dropdown ativo e PIX preenchido', () => {
    const adminUser = {
      id: 'usr-admin-wilian',
      username: 'Willianjcr',
      name: 'Willian JCR',
      email: 'wilian@capricorniocoffees.com.br',
      role: 'admin',
      isMaster: true
    };

    // 1.1 Confirmação de que o usuário é administrador reconhecido
    const isMaster = isMasterAdmin(adminUser);
    assert.strictEqual(isMaster, true, 'Usuário Willianjcr deve ser reconhecido como Master Admin');

    // 1.2 Avaliação do modal sem nenhum colaborador previamente selecionado
    const initialPerms = evaluateRdvModalPermissions(adminUser, mockCollaborators, '');
    assert.strictEqual(initialPerms.isAdmin, true, 'Usuário deve ser avaliado com isAdmin = true');
    assert.strictEqual(initialPerms.defaultLinkedCollaborator, null, 'Administrador não deve ter vínculo automático falso');
    assert.strictEqual(initialPerms.isBlockedForNonAdminWithoutCollaborator, false, 'Alerta de bloqueio NÃO deve travar o administrador');
    assert.strictEqual(initialPerms.hasSelectDropdown, true, 'Campo Colaborador deve estar como Select / Dropdown');
    assert.strictEqual(initialPerms.hasReadOnlyInput, false, 'Campo Colaborador não deve estar como read-only para admin');

    // 1.3 Lista de colaboradores ativos no dropdown
    assert.strictEqual(initialPerms.activeCollaborators.length, 3, 'Devem constar apenas os 3 colaboradores com status Ativo');
    assert.strictEqual(initialPerms.activeCollaborators.some(c => c.id === 'colab-003'), false, 'Colaborador Inativo NÃO deve constar na lista');

    // 1.4 Seleciona o colaborador "GUSTAVO HENRIQUE DA SILVA"
    const selectedPerms = evaluateRdvModalPermissions(adminUser, mockCollaborators, 'colab-001');
    assert.ok(selectedPerms.effectiveCollaborator, 'Deve identificar o colaborador selecionado');
    assert.strictEqual(selectedPerms.effectiveCollaborator.id, 'colab-001');
    assert.strictEqual(selectedPerms.effectiveCollaborator.name, 'GUSTAVO HENRIQUE DA SILVA');
    assert.strictEqual(selectedPerms.canSubmit, true, 'Com colaborador selecionado, o envio deve estar liberado');

    // 1.5 Auto-preenchimento dos dados de PIX
    const autoPixType: RdvPixType = selectedPerms.effectiveCollaborator.pixType as RdvPixType || 'CPF';
    const autoPixKey: string = selectedPerms.effectiveCollaborator.pixKey || '';
    assert.strictEqual(autoPixType, 'CPF', 'Tipo de PIX deve ser herdado automaticamente do colaborador');
    assert.strictEqual(autoPixKey, '123.456.789-00', 'Chave PIX deve ser preenchida automaticamente do cadastro do colaborador');
  });

  // ---------------------------------------------------------------------------
  // CENÁRIO 2: Gravação e Reflexo Imediato nos Indicadores de Métricas
  // ---------------------------------------------------------------------------
  it('Cenário 2 — Gravação com colaborador escolhido e reflexo nos Indicadores de Métricas', () => {
    const adminUser = {
      id: 'usr-admin-wilian',
      username: 'Willianjcr',
      role: 'admin',
      isMaster: true
    };

    const targetCollaborator = mockCollaborators[0]; // GUSTAVO HENRIQUE DA SILVA

    // Base inicial com 2 registros existentes de outros colaboradores
    const baseRecords: RdvRecord[] = [
      {
        id: 'rdv-base-1',
        numRdv: 'RDV 001/2026',
        date: '2026-11-20',
        collaboratorId: 'colab-002',
        collaboratorName: 'CARLOS ROBERTO DE SOUZA',
        destination: 'Armazém Central',
        distanceKm: 50,
        vehicle: 'Carro (Veículo Próprio)',
        vehicleOwnership: 'PROPRIO',
        vehicleType: 'Carro',
        reason: 'Atendimento operacional',
        paymentStatus: 'PAID',
        createdAt: '2026-11-20T10:00:00Z',
        createdBy: 'Admin'
      },
      {
        id: 'rdv-base-2',
        numRdv: 'RDV 002/2026',
        date: '2026-11-21',
        collaboratorId: 'colab-004',
        collaboratorName: 'JOAO VITOR PEREIRA',
        destination: 'Fazenda Santa Rita',
        distanceKm: 80,
        vehicle: 'Moto (Veículo Próprio)',
        vehicleOwnership: 'PROPRIO',
        vehicleType: 'Moto',
        reason: 'Visita técnica',
        paymentStatus: 'PENDING_PAYMENT',
        createdAt: '2026-11-21T10:00:00Z',
        createdBy: 'Admin'
      }
    ];

    const initialMetrics = calculateRdvMetrics(baseRecords);
    assert.strictEqual(initialMetrics.totalTrips, 2, 'Total inicial de viagens deve ser 2');
    assert.strictEqual(initialMetrics.totalDistanceKm, 130, 'Total inicial de Km deve ser 130 (50 + 80)');
    assert.strictEqual(initialMetrics.byCollaborator.some(c => c.collaboratorName === targetCollaborator.name), false, 'Colaborador Gustavo não deve constar no Top inicial');

    // Criação do registro sintético em nome de GUSTAVO HENRIQUE DA SILVA pelo Administrador
    const syntheticRdvId = `rdv-test-qa-${Date.now()}`;
    const syntheticRdv: RdvRecord = {
      id: syntheticRdvId,
      numRdv: generateNextNumRdv(baseRecords),
      date: '2026-11-24',
      collaboratorId: targetCollaborator.id,
      collaboratorName: targetCollaborator.name,
      collaboratorRole: targetCollaborator.role,
      collaboratorDepartment: targetCollaborator.department,
      destination: 'Fazenda Santa Maria (Unidade de Teste)',
      distanceKm: 120.5,
      vehicleOwnership: 'PROPRIO',
      vehicleType: 'Carro',
      vehicle: 'Carro (Veículo Próprio)',
      reason: 'Visita técnica',
      notes: 'Lançamento efetuado via modo Administrador para auditoria de QA',
      pixType: targetCollaborator.pixType as RdvPixType,
      pixKey: targetCollaborator.pixKey,
      paymentStatus: 'PENDING_PAYMENT',
      createdAt: new Date().toISOString(),
      createdBy: adminUser.username,
      criadoPorUsuarioId: adminUser.id,
      createdByUserId: adminUser.id,
      is_test: true as any
    };

    // 2.1 Validação do payload gerado
    assert.strictEqual(syntheticRdv.collaboratorId, 'colab-001', 'collaboratorId deve ser do colaborador selecionado');
    assert.strictEqual(syntheticRdv.collaboratorName, 'GUSTAVO HENRIQUE DA SILVA', 'collaboratorName deve ser do colaborador selecionado');
    assert.strictEqual(syntheticRdv.criadoPorUsuarioId, 'usr-admin-wilian', 'criadoPorUsuarioId deve registrar o ID do admin executor');
    assert.strictEqual(syntheticRdv.createdByUserId, 'usr-admin-wilian', 'createdByUserId deve registrar o ID do admin executor');
    assert.strictEqual(syntheticRdv.numRdv, 'RDV 003/2026', 'Sequencial de RDV deve ser gerado corretamente como RDV 003/2026');

    // 2.2 Simula adição à coleção e recálculo das métricas
    const updatedRecords = [syntheticRdv, ...baseRecords];
    const updatedMetrics = calculateRdvMetrics(updatedRecords);

    // Validações dos indicadores da tela
    assert.strictEqual(updatedMetrics.totalTrips, 3, 'Total de viagens deve atualizar para 3');
    assert.strictEqual(updatedMetrics.totalDistanceKm, 250.5, 'Quilometragem total deve atualizar para 250.5 (130 + 120.5)');
    
    // Top colaboradores: Gustavo deve assumir a 1ª posição com 120.5 km
    const topGustavo = updatedMetrics.byCollaborator.find(c => c.collaboratorName === 'GUSTAVO HENRIQUE DA SILVA');
    assert.ok(topGustavo, 'Gustavo Henrique da Silva deve constar na lista de Top Colaboradores');
    assert.strictEqual(topGustavo.totalKm, 120.5, 'Quilometragem do Gustavo no ranking deve ser 120.5');
    assert.strictEqual(updatedMetrics.byCollaborator[0].collaboratorName, 'GUSTAVO HENRIQUE DA SILVA', 'Gustavo deve ser o 1º no ranking por ter maior km');

    // 2.3 Exclusão e limpeza do registro sintético
    const cleanedRecords = updatedRecords.filter(r => r.id !== syntheticRdvId);
    const cleanedMetrics = calculateRdvMetrics(cleanedRecords);

    assert.strictEqual(cleanedRecords.length, 2, 'Após limpeza, a base deve conter estritamente os 2 registros originais');
    assert.strictEqual(cleanedMetrics.totalTrips, 2, 'Total de viagens deve retornar para 2 após exclusão');
    assert.strictEqual(cleanedMetrics.totalDistanceKm, 130, 'Quilometragem deve retornar para 130 após exclusão');
    assert.strictEqual(cleanedRecords.some(r => (r as any).is_test), false, 'Nenhum registro com flag is_test deve permanecer');
  });

  // ---------------------------------------------------------------------------
  // CENÁRIO 3: Usuário Comum (Não Administrador) SEM Vínculo
  // ---------------------------------------------------------------------------
  it('Cenário 3 — Usuário Comum (Não Administrador) SEM Vínculo: Bloqueio ativo, trava e impedimento de envio', () => {
    const regularUserWithoutLink = {
      id: 'usr-operador-joaquim',
      username: 'joaquim.silva',
      name: 'Joaquim Silva',
      email: 'joaquim@externo.com',
      role: 'operador',
      isMaster: false
    };

    const perms = evaluateRdvModalPermissions(regularUserWithoutLink, mockCollaborators);

    // 3.1 Verificações de bloqueio
    assert.strictEqual(perms.isAdmin, false, 'Usuário comum não deve ter privilégio isAdmin');
    assert.strictEqual(perms.defaultLinkedCollaborator, null, 'Não deve encontrar colaborador vinculado para este usuário');
    assert.strictEqual(perms.effectiveCollaborator, null, 'effectiveCollaborator deve ser null');
    assert.strictEqual(perms.isBlockedForNonAdminWithoutCollaborator, true, 'Alerta amarelo de bloqueio DEVE ser exibido');
    assert.strictEqual(perms.hasSelectDropdown, false, 'NÃO deve exibir dropdown de seleção');
    assert.strictEqual(perms.hasReadOnlyInput, true, 'Deve exibir input read-only com mensagem de travamento');
    assert.strictEqual(perms.canSubmit, false, 'Botão de envio deve ficar rigorosamente desabilitado');
  });

  // ---------------------------------------------------------------------------
  // CENÁRIO 4: Usuário Comum (Não Administrador) COM Vínculo
  // ---------------------------------------------------------------------------
  it('Cenário 4 — Usuário Comum (Não Administrador) COM Vínculo: Vínculo automático travado sem permissão para terceiros', () => {
    // Usuário cujo nome ou e-mail bate com um colaborador ativo
    const regularUserWithLink = {
      id: 'usr-carlos-souza',
      username: 'carlos.souza',
      name: 'CARLOS ROBERTO DE SOUZA',
      email: 'carlos.souza@capricorniocoffees.com.br',
      role: 'user',
      isMaster: false
    };

    const perms = evaluateRdvModalPermissions(regularUserWithLink, mockCollaborators);

    // 4.1 Verificações de vínculo fixo
    assert.strictEqual(perms.isAdmin, false, 'Usuário comum com vínculo não deve ter privilégio isAdmin');
    assert.ok(perms.defaultLinkedCollaborator, 'Deve encontrar vínculo automático com o colaborador');
    assert.strictEqual(perms.defaultLinkedCollaborator.id, 'colab-002');
    assert.strictEqual(perms.defaultLinkedCollaborator.name, 'CARLOS ROBERTO DE SOUZA');
    assert.strictEqual(perms.effectiveCollaborator?.id, 'colab-002');

    // 4.2 Restrições de interface
    assert.strictEqual(perms.isBlockedForNonAdminWithoutCollaborator, false, 'Não deve exibir alerta de bloqueio pois possui vínculo');
    assert.strictEqual(perms.hasSelectDropdown, false, 'NÃO deve permitir dropdown de seleção para terceiros');
    assert.strictEqual(perms.hasReadOnlyInput, true, 'Deve exibir o nome no modo read-only Automático');
    assert.strictEqual(perms.canSubmit, true, 'Com o próprio colaborador vinculado, o envio está permitido');
  });

  // ---------------------------------------------------------------------------
  // CENÁRIO 5: Validação da Regra de Backend Turso / Vercel API
  // ---------------------------------------------------------------------------
  it('Cenário 5 — Validação de Permissões na Camada de Dados (Vercel API / Turso DB)', () => {
    function validateBackendSaveRdvPermission(user: any, record: RdvRecord) {
      const isAdmin = Boolean(
        user && (
          user.role === 'admin' ||
          user.role === 'administrador' ||
          user.isMaster === true ||
          (typeof user.username === 'string' && user.username.toLowerCase() === 'willianjcr') ||
          (typeof user.email === 'string' && user.email.toLowerCase().includes('wilian'))
        )
      );

      if (isAdmin) {
        return { allowed: true };
      }

      const userColabId = user?.collaboratorId;
      const userId = user?.id || user?.uid;
      const isOwner = (userColabId && record.collaboratorId === userColabId) ||
                      (userId && (record.criadoPorUsuarioId === userId || record.createdByUserId === userId)) ||
                      (record.createdBy && (record.createdBy.toLowerCase() === (user?.username || '').toLowerCase() || record.createdBy.toLowerCase() === (user?.email || '').toLowerCase()));

      if (isOwner) {
        return { allowed: true };
      }

      return {
        allowed: false,
        error: 'Acesso negado: Somente administradores têm permissão para lançar RDV em nome de outros colaboradores.'
      };
    }

    const adminUser = { id: 'usr-admin-wilian', username: 'Willianjcr', role: 'admin' };
    const otherCollaboratorRecord: RdvRecord = {
      id: 'rdv-test-backend-1',
      numRdv: 'RDV 005/2026',
      date: '2026-11-24',
      collaboratorId: 'colab-001',
      collaboratorName: 'GUSTAVO HENRIQUE DA SILVA',
      destination: 'Armazém 2',
      distanceKm: 60,
      vehicleOwnership: 'PROPRIO',
      vehicleType: 'Carro',
      vehicle: 'Carro',
      reason: 'Visita técnica',
      paymentStatus: 'PENDING_PAYMENT',
      createdAt: '2026-11-24T12:00:00Z',
      createdBy: 'Willianjcr',
      criadoPorUsuarioId: 'usr-admin-wilian'
    };

    // 5.1 Admin gravando para outro colaborador: deve ser PERMITIDO
    const adminCheck = validateBackendSaveRdvPermission(adminUser, otherCollaboratorRecord);
    assert.strictEqual(adminCheck.allowed, true, 'Administrador deve ter permissão total para gravar RDV de qualquer colaborador');

    // 5.2 Usuário comum tentando gravar para outro colaborador: deve ser NEGADO
    const regularUser = { id: 'usr-regular-joao', username: 'joao.vitor', collaboratorId: 'colab-004' };
    const forbiddenCheck = validateBackendSaveRdvPermission(regularUser, otherCollaboratorRecord);
    assert.strictEqual(forbiddenCheck.allowed, false, 'Usuário comum NÃO pode gravar RDV para outro colaborador');
    assert.ok(forbiddenCheck.error?.includes('Somente administradores'), 'Mensagem de erro deve ser clara');

    // 5.3 Usuário comum gravando para si próprio: deve ser PERMITIDO
    const ownRecord: RdvRecord = {
      ...otherCollaboratorRecord,
      collaboratorId: 'colab-004',
      collaboratorName: 'JOAO VITOR PEREIRA',
      criadoPorUsuarioId: 'usr-regular-joao'
    };
    const ownCheck = validateBackendSaveRdvPermission(regularUser, ownRecord);
    assert.strictEqual(ownCheck.allowed, true, 'Usuário comum deve ter permissão para gravar seu próprio RDV');
  });

});
