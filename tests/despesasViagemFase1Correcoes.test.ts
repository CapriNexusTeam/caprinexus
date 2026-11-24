import { describe, it, expect } from 'vitest';
import { parseCurrencyBR, parseExchangeRate } from '../src/components/despesasViagem/services/currencyService';
import { StorageService, calculateRDVFinancials, ActiveUser } from '../src/components/despesasViagem/services/storage';
import { RDVReport, Expense } from '../src/components/despesasViagem/types/rdv';

describe('Fase 1: Correções Críticas de Cálculo e Permissões — Despesas de Viagem', () => {
  describe('1. Validação de parseCurrencyBR e parseExchangeRate', () => {
    it('deve converter corretamente valor com separador de milhar brasileiro sem truncar para 1.25', () => {
      const val = parseCurrencyBR('1.250,50');
      expect(val).toBe(1250.5);
    });

    it('deve converter corretamente valor sem milhar no formato brasileiro', () => {
      const val = parseCurrencyBR('250,75');
      expect(val).toBe(250.75);
    });

    it('deve converter múltiplos separadores de milhar com centavos', () => {
      const val = parseCurrencyBR('1.250.000,50');
      expect(val).toBe(1250000.5);
    });

    it('deve converter valor com símbolo monetário R$', () => {
      const val = parseCurrencyBR('R$ 3.450,20');
      expect(val).toBe(3450.2);
    });

    it('deve preservar número passado diretamente', () => {
      const val = parseCurrencyBR(1250.5);
      expect(val).toBe(1250.5);
    });

    it('deve retornar 0 para valores vazios ou inválidos', () => {
      expect(parseCurrencyBR('')).toBe(0);
      expect(parseCurrencyBR(null)).toBe(0);
      expect(parseCurrencyBR(undefined)).toBe(0);
      expect(parseCurrencyBR('abc')).toBe(0);
    });

    it('deve converter taxa de câmbio tanto com vírgula quanto com ponto', () => {
      expect(parseExchangeRate('5,6420')).toBe(5.642);
      expect(parseExchangeRate('5.6420')).toBe(5.642);
      expect(parseExchangeRate('')).toBe(1.0);
    });
  });

  describe('2. Validação da Matriz de Permissões RBAC (storage.ts)', () => {
    const travelerUser: ActiveUser = {
      name: 'Viajante Teste',
      email: 'viajante@caprinexus.com.br',
      role: 'Viajante',
      department: 'Operações'
    };

    const financeUser: ActiveUser = {
      name: 'Analista Financeiro',
      email: 'financeiro@caprinexus.com.br',
      role: 'Financeiro',
      department: 'Controladoria'
    };

    const adminUser: ActiveUser = {
      name: 'Administrador Geral',
      email: 'admin@caprinexus.com.br',
      role: 'Administrador',
      department: 'Diretoria'
    };

    it('perfil Financeiro DEVE possuir permissão para gerenciar/lançar notas (canManageExpenses)', () => {
      expect(StorageService.canManageExpenses(financeUser)).toBe(true);
    });

    it('perfil Viajante DEVE possuir permissão para gerenciar/lançar notas (canManageExpenses)', () => {
      expect(StorageService.canManageExpenses(travelerUser)).toBe(true);
    });

    it('perfil Administrador DEVE possuir permissão para gerenciar/lançar notas (canManageExpenses)', () => {
      expect(StorageService.canManageExpenses(adminUser)).toBe(true);
    });

    it('perfil Viajante NÃO DEVE acessar o cockpit de auditoria financeira (canAuditRDV)', () => {
      expect(StorageService.canAuditRDV(travelerUser)).toBe(false);
    });

    it('perfil Financeiro DEVE acessar o cockpit de auditoria financeira (canAuditRDV)', () => {
      expect(StorageService.canAuditRDV(financeUser)).toBe(true);
    });
  });

  describe('3. Recálculo Automático dos Totais Consolidados do RDV', () => {
    const baseRdv: RDVReport = {
      id: 'rdv-test-calc',
      code: 'RDV-2026-999',
      title: 'Viagem de Teste',
      employeeId: 'colab-1',
      employeeName: 'Colaborador Teste',
      employeeRole: 'Viajante',
      departureDate: '2026-11-20',
      returnDate: '2026-11-24',
      destination: 'Paranaguá / PR',
      status: 'Em Análise',
      advanceAmount: 500,
      history: [],
      createdAt: '2026-11-20T10:00:00.000Z',
      updatedAt: '2026-11-20T10:00:00.000Z'
    };

    const expense1: Expense = {
      id: 'exp-1',
      rdvId: 'rdv-test-calc',
      establishment: 'Hotel Teste',
      date: '2026-11-21',
      totalAmount: 1250.5,
      currency: 'BRL',
      paymentMethod: 'Recurso Próprio (Dinheiro/PIX)',
      category: 'Hospedagem',
      verificationStatus: 'Pendente',
      createdAt: '2026-11-21T10:00:00.000Z',
      updatedAt: '2026-11-21T10:00:00.000Z'
    };

    const expense2: Expense = {
      id: 'exp-2',
      rdvId: 'rdv-test-calc',
      establishment: 'Restaurante Teste',
      date: '2026-11-22',
      totalAmount: 149.5,
      currency: 'BRL',
      paymentMethod: 'Cartão Corporativo Visa (final 5945)',
      category: 'Alimentação',
      verificationStatus: 'Pendente',
      createdAt: '2026-11-22T10:00:00.000Z',
      updatedAt: '2026-11-22T10:00:00.000Z'
    };

    it('calculateRDVFinancials deve consolidar exatamente totalExpenses e segregar meios de pagamento', () => {
      const calculated = calculateRDVFinancials(baseRdv, [expense1, expense2], []);
      
      // Total de despesas: 1250.50 + 149.50 = 1400.00
      expect(calculated.totalExpenses).toBe(1400);

      // Despesa corporativa isolada: 149.50
      expect(calculated.financialBreakdown?.totalVisa5945).toBe(149.5);

      // Despesa reembolsável (recurso próprio): 1250.50
      expect(calculated.financialBreakdown?.totalReimbursable).toBe(1250.5);

      // Saldo líquido a reembolsar: 1250.50 - 500 (adiantamento) = 750.50
      expect(calculated.financialBreakdown?.finalBalance).toBe(750.5);
      expect(calculated.financialBreakdown?.additionalReimbursementDue).toBe(750.5);
    });
  });
});
