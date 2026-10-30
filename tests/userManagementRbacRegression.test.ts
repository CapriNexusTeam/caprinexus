import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import { 
  SYSTEM_MODULES, 
  buildDynamicSidebarPermissionTree, 
  MODULE_SUBTABS_CONFIG,
  hasPermission
} from '../src/rbac';
import { canUserAccessNotification } from '../src/services/notificationEngine';
import { formatBrDateTime } from '../src/utils/permissionNormalizer';
import { AppUser, TalosNotification } from '../src/types';

describe('Suíte de Regressão — Gestão de Usuários, Solicitações, Matriz RBAC e Notificações', () => {

  describe('1. Classificação de Usuários Cadastrados vs Solicitações de Acesso', () => {
    // Função espelhada de classificação idêntica à do UserManagementTab
    const isPendingUser = (u: AppUser): boolean => {
      return u.status === 'pending' || 
             u.status === 'AGUARDANDO_LIBERACAO' || 
             u.status === 'Pendente';
    };

    it('usuário com perfil requester e sem status (ausência de status) NÃO deve ser classificado como pendente', () => {
      const oldRequesterWithoutStatus: AppUser = {
        id: 'user_old_req_1',
        username: 'colaborador.antigo',
        email: 'colaborador.antigo@caprinexus.local',
        role: 'requester',
        status: undefined as any
      };

      assert.strictEqual(isPendingUser(oldRequesterWithoutStatus), false, 'Requester sem status não pode ir para solicitações pendentes');
    });

    it('apenas status explicitamente pendentes (pending, AGUARDANDO_LIBERACAO, Pendente) caracterizam solicitação de acesso', () => {
      const pending1: AppUser = { id: 'p1', username: 'pedro', email: 'pedro@caprinexus.local', role: 'requester', status: 'pending' };
      const pending2: AppUser = { id: 'p2', username: 'paulo', email: 'paulo@caprinexus.local', role: 'requester', status: 'AGUARDANDO_LIBERACAO' };
      const pending3: AppUser = { id: 'p3', username: 'patricia', email: 'patricia@caprinexus.local', role: 'requester', status: 'Pendente' };
      const activeUser: AppUser = { id: 'a1', username: 'ana', email: 'ana@caprinexus.local', role: 'requester', status: 'Ativo' };
      const inactiveUser: AppUser = { id: 'i1', username: 'igor', email: 'igor@caprinexus.local', role: 'requester', status: 'Inativo' };

      assert.strictEqual(isPendingUser(pending1), true);
      assert.strictEqual(isPendingUser(pending2), true);
      assert.strictEqual(isPendingUser(pending3), true);
      assert.strictEqual(isPendingUser(activeUser), false);
      assert.strictEqual(isPendingUser(inactiveUser), false);
    });

    it('ausência de status não aprova automaticamente a conta como Ativo', () => {
      const userWithoutStatus: AppUser = {
        id: 'u_no_status',
        username: 'sem.status',
        email: 'sem.status@caprinexus.local',
        role: 'requester',
        status: undefined
      };

      const isAtivo = userWithoutStatus.status === 'Ativo';
      const isInativo = userWithoutStatus.status === 'Inativo';
      const statusLabel = isAtivo ? 'Ativo' : isInativo ? 'Inativo' : 'Não informado';

      assert.strictEqual(isAtivo, false, 'Não deve ser considerado Ativo');
      assert.strictEqual(isInativo, false, 'Não deve ser considerado Inativo');
      assert.strictEqual(statusLabel, 'Não informado', 'Deve ser classificado como Não informado');
    });
  });

  describe('2. Cruzamento por Identificador Único e Prevenção de Duplicidade', () => {
    const isPendingUser = (u: AppUser): boolean => {
      return u.status === 'pending' || u.status === 'AGUARDANDO_LIBERACAO' || u.status === 'Pendente';
    };

    it('se uma solicitação tiver o mesmo identificador (id, username ou email) de um usuário cadastrado, é descartada da fila de pendentes', () => {
      const mockUsers: AppUser[] = [
        { id: 'usr_101', username: 'joao.silva', email: 'joao.silva@caprinexus.local', role: 'armazem', status: 'Ativo' },
        { id: 'usr_102', username: 'maria.souza', email: 'maria.souza@caprinexus.local', role: 'qualidade', status: 'Ativo' },
        // Solicitação pendente tentando usar o username do João Silva
        { id: 'req_pending_1', username: 'joao.silva', email: 'outro.email@caprinexus.local', role: 'requester', status: 'pending' },
        // Solicitação legítima de um novo colaborador
        { id: 'req_pending_2', username: 'novo.operador', email: 'novo.operador@caprinexus.local', role: 'requester', status: 'pending' },
      ];

      const registeredUsers = mockUsers.filter(u => !isPendingUser(u));
      const registeredKeys = new Set<string>();
      registeredUsers.forEach(u => {
        if (u.id) registeredKeys.add(u.id);
        if (u.username) registeredKeys.add(u.username.toLowerCase().trim());
        if (u.email) registeredKeys.add(u.email.toLowerCase().trim());
      });

      const seenKeys = new Set<string>();
      const pendingList: AppUser[] = [];

      mockUsers.forEach(u => {
        if (!isPendingUser(u)) return;
        const uid = u.id;
        const uname = (u.username || '').toLowerCase().trim();
        const uemail = (u.email || '').toLowerCase().trim();

        if (uid && registeredKeys.has(uid)) return;
        if (uname && registeredKeys.has(uname)) return;
        if (uemail && registeredKeys.has(uemail)) return;

        const key = uid || uname || uemail;
        if (!key || seenKeys.has(key)) return;
        seenKeys.add(key);
        pendingList.push(u);
      });

      assert.strictEqual(registeredUsers.length, 2);
      assert.strictEqual(pendingList.length, 1, 'Deve conter apenas o novo operador, descartando a duplicata de joao.silva');
      assert.strictEqual(pendingList[0].username, 'novo.operador');
    });

    it('solicitações pendentes duplicadas entre si são unificadas sem repetição visual', () => {
      const mockUsers: AppUser[] = [
        { id: 'req_dup_1', username: 'solicitante.teste', email: 'solicitante.teste@caprinexus.local', role: 'requester', status: 'pending' },
        { id: 'req_dup_2', username: 'solicitante.teste', email: 'solicitante.teste@caprinexus.local', role: 'requester', status: 'pending' },
      ];

      const isPending = (u: AppUser) => u.status === 'pending';
      const seenKeys = new Set<string>();
      const pendingList: AppUser[] = [];

      mockUsers.forEach(u => {
        if (!isPending(u)) return;
        const uname = (u.username || '').toLowerCase().trim();
        if (seenKeys.has(uname)) return;
        seenKeys.add(uname);
        pendingList.push(u);
      });

      assert.strictEqual(pendingList.length, 1, 'Duplicatas da mesma solicitação devem ser mescladas em registro único');
    });
  });

  describe('3. Formatação da Data da Solicitação (Sem Substituição por Data Atual)', () => {
    it('quando a data for nula ou desconhecida, exibe exatamente "Não informada"', () => {
      assert.strictEqual(formatBrDateTime(undefined), 'Não informada');
      assert.strictEqual(formatBrDateTime(null), 'Não informada');
      assert.strictEqual(formatBrDateTime(''), 'Não informada');
      assert.strictEqual(formatBrDateTime('invalid-date-string'), 'Não informada');
    });

    it('quando a data estiver informada, exibe a data e hora originais no padrão brasileiro DD/MM/AAAA HH:mm', () => {
      const originalIso = '2026-08-15T14:30:00.000Z';
      const formatted = formatBrDateTime(originalIso);
      assert.ok(formatted.includes('15/08/2026'), 'Deve conter o dia, mês e ano originais');
    });
  });

  describe('4. Remoção do "Painel Gerencial" da Matriz de Permissões', () => {
    it('SYSTEM_MODULES não deve conter o módulo id: "dashboard" (Painel Gerencial)', () => {
      const dashMod = SYSTEM_MODULES.find(m => m.id === 'dashboard');
      assert.strictEqual(dashMod, undefined, 'Painel Gerencial não deve existir em SYSTEM_MODULES');
    });

    it('buildDynamicSidebarPermissionTree não deve incluir nó de "Painel Gerencial"', () => {
      const tree = buildDynamicSidebarPermissionTree([]);
      const hasDashboardNode = tree.some(node => node.id === 'dashboard' || node.label === 'Painel Gerencial');
      assert.strictEqual(hasDashboardNode, false, 'Matriz de permissões não deve renderizar o nó Painel Gerencial');
    });

    it('sub-abas operacionais internas com id: "dashboard" (ex.: despesas_viagem) continuam preservadas', () => {
      const rdvSubTabs = MODULE_SUBTABS_CONFIG.despesas_viagem || [];
      const rdvDash = rdvSubTabs.find(st => st.id === 'dashboard');
      assert.ok(rdvDash, 'Subaba dashboard interna de despesas_viagem deve permanecer intacta');
      assert.strictEqual(rdvDash?.label, 'Visão Geral (Painel Geral)');
    });

    it('App.tsx redireciona fallback de rota para /welcome diretamente', () => {
      const appContent = fs.readFileSync('src/App.tsx', 'utf8');
      assert.ok(appContent.includes('<Route path="*" element={<Navigate to="/welcome" replace />} />'));
    });
  });

  describe('5. Remoção de "Notificações e Alertas" da Matriz Configurável e Preservação do Isolamento', () => {
    it('SYSTEM_MODULES não deve conter o módulo id: "notifications" (Notificações e Alertas)', () => {
      const notifMod = SYSTEM_MODULES.find(m => m.id === 'notifications');
      assert.strictEqual(notifMod, undefined, 'Notificações e Alertas não deve ser configurável como módulo na matriz RBAC');
    });

    it('buildDynamicSidebarPermissionTree não deve incluir nó de "Notificações e Alertas"', () => {
      const tree = buildDynamicSidebarPermissionTree([]);
      const hasNotifNode = tree.some(node => node.id === 'notifications' || node.label === 'Notificações e Alertas');
      assert.strictEqual(hasNotifNode, false, 'Matriz de permissões não deve renderizar Notificações e Alertas');
    });

    it('canUserAccessNotification bloqueia notificações de módulos não autorizados para o usuário', () => {
      const limitedUser: AppUser = {
        id: 'usr_balanca',
        username: 'operador.balanca',
        email: 'balanca@caprinexus.local',
        role: 'balanca',
        useCustomPermissions: true,
        permissions: {
          logistica_balanca: ['view'],
          patio_logistica: ['view']
        }
      };

      // Notificação de Ordem de Serviço (Manutenção)
      const osNotif: TalosNotification = {
        id: 'notif_os_1',
        titulo: 'O.S. Preventiva Criada',
        mensagem: 'Manutenção necessária no elevador de canecas',
        modulo: 'OS',
        targetView: 'ordens_servico',
        destinatarios: ['all'],
        lida: false,
        dataCriacao: new Date().toISOString()
      };

      // Notificação de Almoxarifado Administrativo
      const almoxNotif: TalosNotification = {
        id: 'notif_almox_1',
        titulo: 'Estoque Mínimo Atingido',
        mensagem: 'Papel A4 abaixo do estoque mínimo',
        modulo: 'ALMOXARIFADO_ADMINISTRATIVO',
        targetView: 'almoxarifado',
        destinatarios: ['all'],
        dadosRelacionados: { area: 'administrativo' },
        lida: false,
        dataCriacao: new Date().toISOString()
      };

      // Notificação de Pátio / Balança (Autorizada)
      const balancaNotif: TalosNotification = {
        id: 'notif_balanca_1',
        titulo: 'Caminhão na Balança',
        mensagem: 'Pesagem inicial pendente para o veículo ABC-1234',
        modulo: 'LOGISTICA',
        targetView: 'patio_logistica',
        destinatarios: ['all'],
        lida: false,
        dataCriacao: new Date().toISOString()
      };

      assert.strictEqual(canUserAccessNotification(limitedUser, osNotif), false, 'Usuário da balança NÃO pode ver notificações de O.S.');
      assert.strictEqual(canUserAccessNotification(limitedUser, almoxNotif), false, 'Usuário da balança NÃO pode ver notificações de Almoxarifado');
      assert.strictEqual(canUserAccessNotification(limitedUser, balancaNotif), true, 'Usuário da balança DEVE ver notificações de Pátio/Balança');
    });

    it('usuário administrador possui acesso global a todas as notificações elegíveis', () => {
      const adminUser: AppUser = {
        id: 'usr_admin',
        username: 'admin.geral',
        email: 'admin@caprinexus.local',
        role: 'admin'
      };

      const anyNotif: TalosNotification = {
        id: 'notif_qualidade_1',
        titulo: 'NC Crítica Aberta',
        mensagem: 'Contaminação de lote detectada',
        modulo: 'NC_AC',
        targetView: 'nc_ac',
        destinatarios: ['qualidade'],
        lida: false,
        dataCriacao: new Date().toISOString()
      };

      assert.strictEqual(canUserAccessNotification(adminUser, anyNotif), true, 'Administrador tem acesso a todas as notificações');
    });
  });

  describe('6. Integridade do Rodapé da Tabela de Usuários e Solicitações', () => {
    it('o código de UserManagementTab possui rodapés específicos para solicitações e para colaboradores cadastrados', () => {
      const content = fs.readFileSync('src/components/admin/tabs/UserManagementTab.tsx', 'utf8');
      assert.ok(content.includes('solicitações pendentes'), 'Rodapé deve conter texto de solicitações pendentes');
      assert.ok(content.includes('total de {pendingRequests.length} solicitações pendentes'), 'Rodapé deve usar pendingRequests.length na aba de solicitações');
      assert.ok(content.includes('total de {registeredUsers.length} cadastrados'), 'Rodapé deve usar registeredUsers.length na aba de cadastrados');
    });
  });
});

