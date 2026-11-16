import { describe, it, expect } from 'vitest';
import {
  calculateRDVFinancials,
  isCorporateCardVisa5945,
  isCorporateCardAmex69,
  isCorporateCardVisa5947,
  isInvoicedCnpj,
  isOwnResource,
  StorageService,
  ActiveUser
} from '../src/components/despesasViagem/services/storage';
import { CurrencyService } from '../src/components/despesasViagem/services/currencyService';
import { RDVReport, Expense, MileageRecord } from '../src/components/despesasViagem/types/rdv';

describe('Módulo de Despesas de Viagem e Controladoria Financeira - Regras de Negócio', () => {

  it('1. Deve classificar corretamente as 5 modalidades de pagamento e os 3 cartões corporativos', () => {
    expect(isCorporateCardVisa5945('VISA final 5945')).toBe(true);
    expect(isCorporateCardVisa5945('Cartão Corporativo — VISA final 5945')).toBe(true);
    expect(isCorporateCardVisa5945('AMEX final 69')).toBe(false);

    expect(isCorporateCardAmex69('AMEX final 69')).toBe(true);
    expect(isCorporateCardAmex69('Cartão Corporativo — AMEX final 69')).toBe(true);
    expect(isCorporateCardAmex69('VISA final 5945')).toBe(false);

    expect(isCorporateCardVisa5947('VISA final 5947')).toBe(true);
    expect(isCorporateCardVisa5947('Cartão Corporativo — VISA final 5947')).toBe(true);
    expect(isCorporateCardVisa5947('VISA final 5945')).toBe(false);

    expect(isInvoicedCnpj('Faturado CNPJ')).toBe(true);
    expect(isInvoicedCnpj('Faturado pela Empresa')).toBe(true);
    expect(isInvoicedCnpj('Recurso Próprio')).toBe(false);

    // Recurso próprio (despesas pessoais reembolsáveis)
    expect(isOwnResource('Recurso Próprio')).toBe(true);
    expect(isOwnResource('Cartão Pessoal')).toBe(true);
    expect(isOwnResource('PIX')).toBe(true);
    expect(isOwnResource('Dinheiro')).toBe(true);

    // Cartões corporativos e faturado não são recurso próprio
    expect(isOwnResource('VISA final 5945')).toBe(false);
    expect(isOwnResource('AMEX final 69')).toBe(false);
    expect(isOwnResource('VISA final 5947')).toBe(false);
    expect(isOwnResource('Faturado CNPJ')).toBe(false);
  });

  it('2. Regra Estrita: Somente despesas com Recurso Próprio (+ km) geram reembolso ao colaborador', () => {
    const baseRdv: RDVReport = {
      id: 'rdv-test-1',
      code: 'RDV-2026-001',
      title: 'Viagem Técnica Betim',
      destination: 'Betim / MG',
      purpose: 'Alinhamento Operacional',
      employeeName: 'Carlos Silva',
      employeeEmail: 'carlos.silva@caprinexus.com.br',
      department: 'Operações',
      departureDate: '2026-11-10',
      returnDate: '2026-11-12',
      status: 'Em conferência financeira',
      advanceAmount: 500.0, // Adiantamento recebido: R$ 500,00
      createdAt: '2026-11-10T08:00:00Z',
      updatedAt: '2026-11-12T18:00:00Z',
      history: []
    };

    const expenses: Expense[] = [
      // 1. Hotel no VISA final 5945 (R$ 800,00) - pago pela empresa, NÃO reembolsa colaborador
      {
        id: 'exp-1',
        rdvId: 'rdv-test-1',
        establishment: 'Hotel Ibis Betim',
        date: '2026-11-10',
        totalAmount: 800.0,
        category: 'Hospedagem',
        paymentMethod: 'VISA final 5945',
        isFiscalDocument: true,
        items: [],
        createdAt: '2026-11-10T10:00:00Z',
        updatedAt: '2026-11-10T10:00:00Z'
      },
      // 2. Aluguel de Carro no AMEX final 69 (R$ 600,00) - pago pela empresa, NÃO reembolsa colaborador
      {
        id: 'exp-2',
        rdvId: 'rdv-test-1',
        establishment: 'Localiza Rent a Car',
        date: '2026-11-10',
        totalAmount: 600.0,
        category: 'Transporte',
        paymentMethod: 'AMEX final 69',
        isFiscalDocument: true,
        items: [],
        createdAt: '2026-11-10T11:00:00Z',
        updatedAt: '2026-11-10T11:00:00Z'
      },
      // 3. Passagens no VISA final 5947 (R$ 1200,00) - pago pela empresa, NÃO reembolsa colaborador
      {
        id: 'exp-3',
        rdvId: 'rdv-test-1',
        establishment: 'LATAM Airlines',
        date: '2026-11-09',
        totalAmount: 1200.0,
        category: 'Passagens',
        paymentMethod: 'VISA final 5947',
        isFiscalDocument: true,
        items: [],
        createdAt: '2026-11-09T14:00:00Z',
        updatedAt: '2026-11-09T14:00:00Z'
      },
      // 4. Insumos faturados CNPJ (R$ 450,00) - pago pela empresa, NÃO reembolsa colaborador
      {
        id: 'exp-4',
        rdvId: 'rdv-test-1',
        establishment: 'Fornecedor Industrial Ltda',
        date: '2026-11-11',
        totalAmount: 450.0,
        category: 'Despesas operacionais',
        paymentMethod: 'Faturado CNPJ',
        isFiscalDocument: true,
        items: [],
        createdAt: '2026-11-11T09:00:00Z',
        updatedAt: '2026-11-11T09:00:00Z'
      },
      // 5. Refeição com Recurso Próprio (R$ 700,00) - desembolso do colaborador
      {
        id: 'exp-5',
        rdvId: 'rdv-test-1',
        establishment: 'Restaurante Fogão de Minas',
        date: '2026-11-11',
        totalAmount: 700.0,
        category: 'Alimentação',
        paymentMethod: 'Recurso Próprio',
        isFiscalDocument: true,
        items: [],
        createdAt: '2026-11-11T13:00:00Z',
        updatedAt: '2026-11-11T13:00:00Z'
      }
    ];

    const computed = calculateRDVFinancials(baseRdv, expenses, []);

    // Total Geral de Despesas: 800 + 600 + 1200 + 450 + 700 = 3750
    expect(computed.totalExpenses).toBe(3750.0);

    // Totais individualizados por cartão
    expect(computed.corporateCardTotals?.visa5945).toBe(800.0);
    expect(computed.corporateCardTotals?.amex69).toBe(600.0);
    expect(computed.corporateCardTotals?.visa5947).toBe(1200.0);
    expect(computed.corporateCardTotals?.faturadoCnpj).toBe(450.0);
    expect(computed.corporateCardTotals?.recursoProprio).toBe(700.0);

    // Total Reembolsável: APENAS o Recurso Próprio (R$ 700,00)
    expect(computed.financialBreakdown?.totalReimbursable).toBe(700.0);

    // Conciliação do adiantamento:
    // Colaborador recebeu R$ 500,00 e gastou R$ 700,00 de recurso próprio
    // Saldo Final = 700 - 500 = +200 (Empresa deve reembolsar adicionalmente R$ 200,00)
    expect(computed.financialBreakdown?.finalBalance).toBe(200.0);
    expect(computed.financialBreakdown?.additionalReimbursementDue).toBe(200.0);
    expect(computed.financialBreakdown?.refundDue).toBe(0.0);
  });

  it('3. Deve apurar saldo a devolver quando o adiantamento recebido for maior que as despesas em recurso próprio', () => {
    const baseRdv: RDVReport = {
      id: 'rdv-test-2',
      code: 'RDV-2026-002',
      title: 'Visita Técnica Interior',
      destination: 'Varginha / MG',
      purpose: 'Auditoria de Qualidade',
      employeeName: 'Ana Flávia',
      employeeEmail: 'ana.flavia@caprinexus.com.br',
      department: 'Qualidade',
      departureDate: '2026-11-12',
      returnDate: '2026-11-13',
      status: 'Em conferência financeira',
      advanceAmount: 1000.0, // Adiantamento recebido: R$ 1.000,00
      createdAt: '2026-11-12T08:00:00Z',
      updatedAt: '2026-11-13T18:00:00Z',
      history: []
    };

    const expenses: Expense[] = [
      // Hospedagem no cartão corporativo (não conta como reembolso)
      {
        id: 'exp-20',
        rdvId: 'rdv-test-2',
        establishment: 'Hotel Class Varginha',
        date: '2026-11-12',
        totalAmount: 500.0,
        category: 'Hospedagem',
        paymentMethod: 'VISA final 5945',
        isFiscalDocument: true,
        items: [],
        createdAt: '2026-11-12T10:00:00Z',
        updatedAt: '2026-11-12T10:00:00Z'
      },
      // Almoço e jantar com Recurso Próprio (R$ 350,00)
      {
        id: 'exp-21',
        rdvId: 'rdv-test-2',
        establishment: 'Restaurante e Churrascaria',
        date: '2026-11-12',
        totalAmount: 350.0,
        category: 'Alimentação',
        paymentMethod: 'Recurso Próprio',
        isFiscalDocument: true,
        items: [],
        createdAt: '2026-11-12T13:00:00Z',
        updatedAt: '2026-11-12T13:00:00Z'
      }
    ];

    const computed = calculateRDVFinancials(baseRdv, expenses, []);

    // Total despesas gerais = 500 + 350 = 850
    expect(computed.totalExpenses).toBe(850.0);

    // Total reembolsável ao colaborador = 350.0
    expect(computed.financialBreakdown?.totalReimbursable).toBe(350.0);

    // Conciliação do adiantamento:
    // Recebeu R$ 1.000,00 e realizou R$ 350,00 com recurso próprio.
    // Saldo Final = 350 - 1000 = -650 (Colaborador deve DEVOLVER R$ 650,00 à empresa)
    expect(computed.financialBreakdown?.finalBalance).toBe(-650.0);
    expect(computed.financialBreakdown?.refundDue).toBe(650.0);
    expect(computed.financialBreakdown?.additionalReimbursementDue).toBe(0.0);
  });

  it('4. Suporte cambial às 7 moedas oficiais (BRL, USD, EUR, JPY, QAR, KES, PEN) com conversão precisa', () => {
    const currencies = CurrencyService.getSupportedCurrencies();
    const codes = currencies.map(c => c.code);

    expect(codes).toContain('BRL');
    expect(codes).toContain('USD');
    expect(codes).toContain('EUR');
    expect(codes).toContain('JPY');
    expect(codes).toContain('QAR');
    expect(codes).toContain('KES');
    expect(codes).toContain('PEN');

    // Taxas de câmbio
    const usdRate = CurrencyService.getExchangeRate('USD');
    expect(usdRate.rate).toBeGreaterThan(0);

    const eurRate = CurrencyService.getExchangeRate('EUR');
    expect(eurRate.rate).toBeGreaterThan(0);

    const qarRate = CurrencyService.getExchangeRate('QAR');
    expect(qarRate.rate).toBeGreaterThan(0);

    const kesRate = CurrencyService.getExchangeRate('KES');
    expect(kesRate.rate).toBeGreaterThan(0);

    const penRate = CurrencyService.getExchangeRate('PEN');
    expect(penRate.rate).toBeGreaterThan(0);

    // Teste de conversão para BRL
    const convertedQar = CurrencyService.convertAmount(100, 'QAR');
    expect(convertedQar.convertedAmountBrl).toBeCloseTo(100 * qarRate.rate, 2);
    expect(convertedQar.currency).toBe('QAR');
    expect(convertedQar.originalAmount).toBe(100);
  });

  it('5. Permissões de Abas RBAC estritas para Viajante, Financeiro e Administrador', () => {
    const travelerUser: ActiveUser = {
      name: 'Viajante Teste',
      email: 'viajante@caprinexus.com.br',
      role: 'Viajante',
      department: 'Vendas'
    };

    const financeUser: ActiveUser = {
      name: 'Auditor Financeiro',
      email: 'financeiro@caprinexus.com.br',
      role: 'Financeiro',
      department: 'Controladoria'
    };

    const adminUser: ActiveUser = {
      name: 'Admin Geral',
      email: 'admin@caprinexus.com.br',
      role: 'Administrador',
      department: 'TI'
    };

    const travelerTabs = StorageService.getAllowedTabsForUser(travelerUser);
    expect(travelerTabs).toContain('dashboard');
    expect(travelerTabs).toContain('rdvs');
    expect(travelerTabs).toContain('expenses');
    expect(travelerTabs).not.toContain('approvals');
    expect(travelerTabs).not.toContain('admin');

    const financeTabs = StorageService.getAllowedTabsForUser(financeUser);
    expect(financeTabs).toContain('approvals');
    expect(financeTabs).toContain('reembolsos');
    expect(financeTabs).toContain('cartoes');
    expect(financeTabs).toContain('expenses');
    expect(financeTabs).not.toContain('admin');

    const adminTabs = StorageService.getAllowedTabsForUser(adminUser);
    expect(adminTabs).toContain('dashboard');
    expect(adminTabs).toContain('rdvs');
    expect(adminTabs).toContain('approvals');
    expect(adminTabs).toContain('reembolsos');
    expect(adminTabs).toContain('cartoes');
    expect(adminTabs).toContain('admin');
    expect(adminTabs).toContain('settings');
  });
});
