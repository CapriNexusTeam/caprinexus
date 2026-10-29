import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  RdvRecord,
  RdvFilterState,
  DEFAULT_FLEET_VEHICLES,
  RDV_PAYMENT_STATUS_LABELS
} from '../src/components/rdv/types/rdv';
import {
  generateNextNumRdv,
  filterRdvRecords,
  calculateRdvMetrics,
  isUserAuthorizedForPayment,
  getLocalDateStr,
  formatLocalDateBr
} from '../src/components/rdv/services/rdvService';

describe('Módulo RDV — Regressão e Validação das Regras de Negócio', () => {

  it('1. Deve gerar código sequencial no formato homologado (RDV XXX/AAAA) corretamente', () => {
    const year = new Date().getFullYear();
    const emptyRecords: RdvRecord[] = [];
    const firstCode = generateNextNumRdv(emptyRecords);
    assert.strictEqual(firstCode, `RDV 001/${year}`);

    const existing: RdvRecord[] = [
      {
        id: '1',
        numRdv: `RDV-${year}-001`,
        date: '2026-10-20',
        collaboratorId: 'c1',
        collaboratorName: 'João Silva',
        destination: 'Fazenda Santa Maria',
        distanceKm: 85,
        vehicle: 'Fiat Strada',
        reason: 'Visita técnica',
        paymentStatus: 'PENDING_PAYMENT',
        createdAt: new Date().toISOString(),
        createdBy: 'Admin'
      },
      {
        id: '2',
        numRdv: `RDV-${year}-009`,
        date: '2026-10-21',
        collaboratorId: 'c2',
        collaboratorName: 'Carlos Souza',
        destination: 'Armazém Central',
        distanceKm: 42,
        vehicle: 'VW Gol',
        reason: 'Entrega de documento',
        paymentStatus: 'PAID',
        createdAt: new Date().toISOString(),
        createdBy: 'Admin'
      }
    ];

    const nextCode = generateNextNumRdv(existing);
    assert.strictEqual(nextCode, `RDV 010/${year}`);
  });

  it('2. Deve calcular a quilometragem total SUM(distanceKm) e métricas consolidadas', () => {
    const testRecords: RdvRecord[] = [
      {
        id: '1',
        numRdv: 'RDV-2026-001',
        date: '2026-10-10',
        collaboratorId: 'col-1',
        collaboratorName: 'Mariana Lima',
        destination: 'Unidade Varginha',
        distanceKm: 120,
        vehicle: 'Fiat Strada',
        reason: 'Visita técnica',
        paymentStatus: 'PENDING_PAYMENT',
        createdAt: new Date().toISOString(),
        createdBy: 'Admin'
      },
      {
        id: '2',
        numRdv: 'RDV-2026-002',
        date: '2026-10-12',
        collaboratorId: 'col-1',
        collaboratorName: 'Mariana Lima',
        destination: 'Produtor Associado',
        distanceKm: 60,
        vehicle: 'Fiat Strada',
        reason: 'Atendimento externo',
        paymentStatus: 'PAID',
        createdAt: new Date().toISOString(),
        createdBy: 'Admin'
      },
      {
        id: '3',
        numRdv: 'RDV-2026-003',
        date: '2026-10-15',
        collaboratorId: 'col-2',
        collaboratorName: 'Roberto Alves',
        destination: 'Oficina Mecânica',
        distanceKm: 45,
        vehicle: 'Chevrolet Onix',
        reason: 'Manutenção',
        paymentStatus: 'PENDING_PAYMENT',
        createdAt: new Date().toISOString(),
        createdBy: 'Admin'
      }
    ];

    const metrics = calculateRdvMetrics(testRecords);

    // Total de viagens
    assert.strictEqual(metrics.totalTrips, 3);
    // Soma da distância total (120 + 60 + 45 = 225)
    assert.strictEqual(metrics.totalDistanceKm, 225);
    // Pendentes (120 + 45 = 165 km, 2 viagens)
    assert.strictEqual(metrics.pendingCount, 2);
    assert.strictEqual(metrics.pendingDistanceKm, 165);
    // Pagas (60 km, 1 viagem)
    assert.strictEqual(metrics.paidCount, 1);
    assert.strictEqual(metrics.paidDistanceKm, 60);
    // Colaboradores distintos
    assert.strictEqual(metrics.distinctCollaborators, 2);
    // Veículos distintos
    assert.strictEqual(metrics.distinctVehicles, 2);

    // Ranking por colaborador
    assert.strictEqual(metrics.byCollaborator[0].collaboratorName, 'Mariana Lima');
    assert.strictEqual(metrics.byCollaborator[0].totalKm, 180);
    assert.strictEqual(metrics.byCollaborator[0].tripsCount, 2);
  });

  it('3. Deve filtrar reativamente por status financeiro, colaborador e período', () => {
    const records: RdvRecord[] = [
      {
        id: '1',
        numRdv: 'RDV-2026-001',
        date: '2026-10-01',
        collaboratorId: 'col-1',
        collaboratorName: 'Mariana Lima',
        destination: 'Ponto A',
        distanceKm: 100,
        vehicle: 'Fiat Strada',
        reason: 'Visita técnica',
        paymentStatus: 'PENDING_PAYMENT',
        createdAt: new Date().toISOString(),
        createdBy: 'Admin'
      },
      {
        id: '2',
        numRdv: 'RDV-2026-002',
        date: '2026-10-15',
        collaboratorId: 'col-2',
        collaboratorName: 'Roberto Alves',
        destination: 'Ponto B',
        distanceKm: 50,
        vehicle: 'VW Gol',
        reason: 'Manutenção',
        paymentStatus: 'PAID',
        createdAt: new Date().toISOString(),
        createdBy: 'Admin'
      }
    ];

    // Filtro por Status PAID
    const filterPaid: RdvFilterState = {
      period: 'all',
      paymentStatus: 'PAID'
    };
    const resPaid = filterRdvRecords(records, filterPaid);
    assert.strictEqual(resPaid.length, 1);
    assert.strictEqual(resPaid[0].numRdv, 'RDV-2026-002');

    // Filtro por Colaborador
    const filterCol: RdvFilterState = {
      period: 'all',
      collaboratorId: 'col-1'
    };
    const resCol = filterRdvRecords(records, filterCol);
    assert.strictEqual(resCol.length, 1);
    assert.strictEqual(resCol[0].collaboratorName, 'Mariana Lima');

    // Filtro Personalizado por Datas
    const filterCustom: RdvFilterState = {
      period: 'custom',
      startDate: '2026-10-10',
      endDate: '2026-10-20'
    };
    const resCustom = filterRdvRecords(records, filterCustom);
    assert.strictEqual(resCustom.length, 1);
    assert.strictEqual(resCustom[0].numRdv, 'RDV-2026-002');
  });

  it('4. Deve proteger rigorosamente as permissões de pagamento apenas para administradores', () => {
    // Usuário comum ou nulo
    assert.strictEqual(isUserAuthorizedForPayment(null), false);
    assert.strictEqual(isUserAuthorizedForPayment(undefined), false);
    assert.strictEqual(isUserAuthorizedForPayment({ role: 'operador' }), false);
    assert.strictEqual(isUserAuthorizedForPayment({ role: 'colaborador' }), false);

    // Administradores autorizados
    assert.strictEqual(isUserAuthorizedForPayment({ role: 'admin' }), true);
    assert.strictEqual(isUserAuthorizedForPayment({ role: 'administrador' }), true);
    assert.strictEqual(isUserAuthorizedForPayment({ role: 'adm' }), true);
    assert.strictEqual(isUserAuthorizedForPayment({ role: 'Master Admin' }), true);
    assert.strictEqual(isUserAuthorizedForPayment({ isMaster: true }), true);
    assert.strictEqual(isUserAuthorizedForPayment({ canAuthorizePayment: true }), true);
    assert.strictEqual(isUserAuthorizedForPayment({ governanceAuthorized: true }), true);
    assert.strictEqual(isUserAuthorizedForPayment({ rdvAccess: { financeiro: true } }), true);
  });

  it('5. Deve formatar datas brasileiras corretamente', () => {
    assert.strictEqual(formatLocalDateBr('2026-10-28'), '28/10/2026');
    assert.strictEqual(formatLocalDateBr('2026-05-04T14:30:00Z'), '04/05/2026');
    assert.strictEqual(formatLocalDateBr(''), '-');
  });
});

