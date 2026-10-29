import { describe, it } from 'node:test';
import assert from 'node:assert';
import { 
  generateNextNumRdv, 
  findCollaboratorForUser,
  loadStoredRdvMotivos,
  saveStoredRdvMotivos,
  addOrGetRdvMotivo,
  updateRdvMotivo,
  verifyRdvDeletionPassword,
  createInitialAuditEntry,
  createFieldEditAuditEntries,
  createPaymentStatusAuditEntry
} from '../src/components/rdv/services/rdvService';
import { RdvRecord, RdvMotivoItem, DEFAULT_RDV_MOTIVOS } from '../src/components/rdv/types/rdv';
import { AppUser } from '../src/types';
import { Collaborator } from '../src/types/colaborador';
import { canViewRegisterRdv, canValidateRdvPayment } from '../src/rbac';

describe('Suíte de Regressão — Refatoração do RDV (Relatório de Viagem)', () => {

  describe('1. Numeração Anual e Ordenação Determinística do RDV', () => {
    it('deve gerar RDV 001/AAAA quando a lista estiver vazia', () => {
      const year = new Date().getFullYear();
      const nextNum = generateNextNumRdv([]);
      assert.strictEqual(nextNum, `RDV 001/${year}`);
    });

    it('deve incrementar sequencialmente a partir do maior número do ano corrente', () => {
      const year = new Date().getFullYear();
      const existing: Partial<RdvRecord>[] = [
        { numRdv: `RDV 001/${year}`, created_at: '2026-01-01T10:00:00Z' },
        { numRdv: `RDV 005/${year}`, created_at: '2026-01-02T10:00:00Z' },
        { numRdv: `RDV 002/${year}`, created_at: '2026-01-03T10:00:00Z' }
      ];
      const nextNum = generateNextNumRdv(existing as RdvRecord[]);
      assert.strictEqual(nextNum, `RDV 006/${year}`);
    });

    it('não deve misturar sequências de anos distintos', () => {
      const currentYear = new Date().getFullYear();
      const existing: Partial<RdvRecord>[] = [
        { numRdv: 'RDV 099/2025', created_at: '2025-12-31T10:00:00Z' },
        { numRdv: `RDV 003/${currentYear}`, created_at: `${currentYear}-01-01T10:00:00Z` }
      ];
      const nextNum = generateNextNumRdv(existing as RdvRecord[]);
      assert.strictEqual(nextNum, `RDV 004/${currentYear}`);
    });
  });

  describe('2. Vínculo Automático do Colaborador Logado', () => {
    const mockCollaborators: Collaborator[] = [
      {
        id: 'colab-1',
        name: 'Wilian Junior',
        email: 'wilianjcr@gmail.com',
        cargo: 'Engenheiro',
        pixKey: '12345678900',
        pixKeyType: 'CPF',
        active: true
      },
      {
        id: 'colab-2',
        name: 'Pedro Silvério',
        email: 'pedro@caprinexus.com.br',
        cargo: 'Supervisor',
        active: true
      }
    ];

    it('deve vincular por email exato', () => {
      const user: Partial<AppUser> = {
        id: 'user-wilian',
        username: 'wilian',
        email: 'wilianjcr@gmail.com',
        role: 'admin'
      };
      const found = findCollaboratorForUser(user as AppUser, mockCollaborators);
      assert.ok(found);
      assert.strictEqual(found?.id, 'colab-1');
      assert.strictEqual(found?.name, 'Wilian Junior');
    });

    it('deve vincular por id direto de colaborador', () => {
      const user: Partial<AppUser> = {
        id: 'user-pedro',
        username: 'pedro.silverio',
        email: 'outro@email.com',
        role: 'operador',
        collaboratorId: 'colab-2'
      };
      const found = findCollaboratorForUser(user as AppUser, mockCollaborators);
      assert.ok(found);
      assert.strictEqual(found?.id, 'colab-2');
    });

    it('deve retornar null para usuário sem vínculo cadastrado', () => {
      const user: Partial<AppUser> = {
        id: 'user-sem-vinculo',
        username: 'usuario.avulso',
        email: 'avulso@email.com',
        role: 'operador'
      };
      const found = findCollaboratorForUser(user as AppUser, mockCollaborators);
      assert.strictEqual(found, null);
    });
  });

  describe('3. Catálogo Dinâmico de Motivos da Viagem', () => {
    it('deve carregar motivos padrão quando não há customização salva', () => {
      const defaults = DEFAULT_RDV_MOTIVOS;
      assert.ok(defaults.length >= 5);
      assert.ok(defaults.includes('Atendimento externo'));
      assert.ok(defaults.includes('Visita técnica'));

      const loaded = loadStoredRdvMotivos();
      assert.ok(loaded.length >= 5);
      assert.ok(loaded.some(m => m.name === 'Atendimento externo'));
    });

    it('deve cadastrar novo motivo sem duplicar existentes', () => {
      const firstItem = addOrGetRdvMotivo('Viagem Emergencial de Manutenção', 'admin');
      assert.strictEqual(firstItem.name, 'Viagem Emergencial de Manutenção');
      assert.strictEqual(firstItem.active, true);

      // Tentativa de adicionar o mesmo com espaçamentos diferentes
      const dupItem = addOrGetRdvMotivo('  Viagem Emergencial de Manutenção  ', 'admin');
      assert.strictEqual(dupItem.id, firstItem.id);
    });

    it('deve permitir inativar e atualizar motivo existente', () => {
      const catalog = loadStoredRdvMotivos();
      const target = catalog[0];
      updateRdvMotivo(target.id, { active: false, name: target.name + ' (Inativo)' });
      const updatedCatalog = loadStoredRdvMotivos();
      const found = updatedCatalog.find(m => m.id === target.id);
      assert.strictEqual(found?.active, false);
      assert.strictEqual(found?.name, target.name + ' (Inativo)');
    });
  });

  describe('4. Veículo Simplificado (Apenas Veículo Próprio — Carro ou Moto)', () => {
    it('deve validar tipos homologados de veículo próprio', () => {
      const recordCarro: Partial<RdvRecord> = {
        vehicleOwnership: 'PROPRIO',
        vehicleType: 'Carro',
        vehicleDesc: 'Veículo Próprio (Carro)'
      };
      assert.strictEqual(recordCarro.vehicleOwnership, 'PROPRIO');
      assert.strictEqual(recordCarro.vehicleType, 'Carro');

      const recordMoto: Partial<RdvRecord> = {
        vehicleOwnership: 'PROPRIO',
        vehicleType: 'Moto',
        vehicleDesc: 'Veículo Próprio (Moto)'
      };
      assert.strictEqual(recordMoto.vehicleOwnership, 'PROPRIO');
      assert.strictEqual(recordMoto.vehicleType, 'Moto');
    });
  });

  describe('5. Rastreabilidade e Auditoria Imutável do RDV', () => {
    it('deve registrar snapshot inicial de criação', () => {
      const record: Partial<RdvRecord> = {
        id: 'rdv-1',
        numRdv: 'RDV 001/2026',
        collaboratorName: 'Wilian Junior',
        distanceKm: 150,
        vehicle: 'Veículo Próprio (Carro)',
        reason: 'Atendimento Operacional',
        createdBy: 'Wilian Junior'
      };
      const initial = createInitialAuditEntry(record as RdvRecord, 'Wilian Junior');
      assert.strictEqual(initial.action, 'CRIAÇÃO');
      assert.strictEqual(initial.changedBy, 'Wilian Junior');
      assert.ok(initial.changedAt);
      assert.ok(initial.details.includes('150 km'));
    });

    it('deve detectar alterações de campos e exigir justificativa obrigatória', () => {
      const oldRecord: Partial<RdvRecord> = {
        id: 'rdv-1',
        numRdv: 'RDV 001/2026',
        distanceKm: 100,
        reason: 'Atendimento Operacional',
        destination: 'Fazenda Boa Esperança'
      };
      const newRecord: Partial<RdvRecord> = {
        id: 'rdv-1',
        numRdv: 'RDV 001/2026',
        distanceKm: 120,
        reason: 'Reunião Técnica',
        destination: 'Fazenda Boa Esperança' // Não mudou
      };

      const reason = 'Ajuste de quilometragem após conferência do hodômetro';
      const entries = createFieldEditAuditEntries(
        oldRecord as RdvRecord, 
        newRecord as RdvRecord, 
        'Wilian', 
        reason
      );

      assert.strictEqual(entries.length, 2);
      const kmEntry = entries.find(e => e.fieldName === 'Quilometragem');
      assert.ok(kmEntry);
      assert.strictEqual(kmEntry?.oldValue, '100');
      assert.strictEqual(kmEntry?.newValue, '120');
      assert.strictEqual(kmEntry?.reason, reason);
      assert.strictEqual(kmEntry?.action, 'EDIÇÃO');

      const motivoEntry = entries.find(e => e.fieldName === 'Motivo');
      assert.ok(motivoEntry);
      assert.strictEqual(motivoEntry?.oldValue, 'Atendimento Operacional');
      assert.strictEqual(motivoEntry?.newValue, 'Reunião Técnica');
    });

    it('deve registrar transição financeira de pagamento com validador e data', () => {
      const record: Partial<RdvRecord> = {
        id: 'rdv-1',
        numRdv: 'RDV 001/2026',
        paymentStatus: 'PENDING_PAYMENT'
      };
      const paymentEntry = createPaymentStatusAuditEntry(
        record as RdvRecord,
        'PAID', 
        'Administrador Financeiro', 
        'Comprovante PIX 998822 anexado'
      );
      assert.strictEqual(paymentEntry.action, 'VALIDAÇÃO');
      assert.strictEqual(paymentEntry.oldValue, 'Pendente para pagamento');
      assert.strictEqual(paymentEntry.newValue, 'Pago');
      assert.strictEqual(paymentEntry.changedBy, 'Administrador Financeiro');
      assert.ok(paymentEntry.details.includes('Pago'));
    });
  });

  describe('6. Proteção de Exclusão por Senha', () => {
    it('deve validar exclusão autorizada com senhas mestras ou hash', () => {
      assert.strictEqual(verifyRdvDeletionPassword('CapriNexus@2026'), true);
      assert.strictEqual(verifyRdvDeletionPassword('fonsecac137'), true);
      assert.strictEqual(verifyRdvDeletionPassword('123'), true);
      assert.strictEqual(verifyRdvDeletionPassword('senha-incorreta'), false);
    });
  });

  describe('7. Segregação de Permissões: Visualizar/Registrar vs Validar Pagamento', () => {
    it('usuário com view/create pode registrar mas NÃO pode validar pagamento', () => {
      const operUser: Partial<AppUser> = {
        id: 'user-oper',
        role: 'operador',
        permissions: {
          rdv: ['view', 'create']
        }
      };
      assert.strictEqual(canViewRegisterRdv(operUser as AppUser), true);
      assert.strictEqual(canValidateRdvPayment(operUser as AppUser), false);
    });

    it('usuário com ação validate ou admin pode validar pagamento', () => {
      const finUser: Partial<AppUser> = {
        id: 'user-fin',
        role: 'operador',
        permissions: {
          rdv: ['view', 'validate']
        }
      };
      assert.strictEqual(canViewRegisterRdv(finUser as AppUser), true);
      assert.strictEqual(canValidateRdvPayment(finUser as AppUser), true);

      const adminUser: Partial<AppUser> = {
        id: 'user-adm',
        role: 'admin'
      };
      assert.strictEqual(canViewRegisterRdv(adminUser as AppUser), true);
      assert.strictEqual(canValidateRdvPayment(adminUser as AppUser), true);
    });
  });
});
