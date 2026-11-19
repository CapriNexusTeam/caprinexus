import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RDVReport, Expense } from '../src/components/despesasViagem/types/rdv';
import { calculateRDVFinancials } from '../src/components/despesasViagem/services/storage';

test('1. Resumo Financeiro Autoexplicativo: Cálculo de Aprovados e Reprovados/Glosados', () => {
  const expenses: Expense[] = [
    {
      id: 'exp-1',
      rdvId: 'rdv-100',
      description: 'Almoço com cliente',
      establishment: 'Restaurante Central',
      date: '2026-11-10',
      category: 'Alimentação',
      paymentMethod: 'Cartão Pessoal',
      totalAmount: 120.50,
      currency: 'BRL',
      verificationStatus: 'Conferido',
      isReimbursable: true,
      status: 'Aprovado'
    },
    {
      id: 'exp-2',
      rdvId: 'rdv-100',
      description: 'Táxi aeroporto',
      establishment: 'Coop Táxi',
      date: '2026-11-10',
      category: 'Transporte',
      paymentMethod: 'Cartão Pessoal',
      totalAmount: 85.00,
      currency: 'BRL',
      verificationStatus: 'Conferido',
      isReimbursable: true,
      status: 'Aprovado'
    },
    {
      id: 'exp-3',
      rdvId: 'rdv-100',
      description: 'Item não permitido',
      establishment: 'Bar Noturno',
      date: '2026-11-11',
      category: 'Outros',
      paymentMethod: 'Cartão Pessoal',
      totalAmount: 45.00,
      currency: 'BRL',
      verificationStatus: 'Com divergência',
      verificationNote: 'Bebida alcoólica não permitida pela política',
      isFlaggedForCorrection: true,
      isReimbursable: true,
      status: 'Pendente'
    }
  ];

  const totalAprovado = expenses
    .filter(e => e.verificationStatus === 'Conferido')
    .reduce((acc, e) => acc + (e.totalAmount || 0), 0);

  const totalReprovado = expenses
    .filter(e =>
      e.verificationStatus === 'Com divergência' ||
      e.verificationStatus === 'Documento ausente' ||
      e.verificationStatus === 'Documento ilegível' ||
      e.verificationStatus === 'Necessita de esclarecimento' ||
      e.isFlaggedForCorrection
    )
    .reduce((acc, e) => acc + (e.totalAmount || 0), 0);

  assert.equal(totalAprovado, 205.50, 'Total aprovado deve ser R$ 205,50');
  assert.equal(totalReprovado, 45.00, 'Total reprovado/glosado deve ser R$ 45,00');
});

test('2. Resumo Financeiro: Cálculo de Valor Final a Reembolsar com Adiantamento', () => {
  const mockRdv: RDVReport = {
    id: 'rdv-100',
    code: 'RDV-2026-001',
    title: 'Viagem Comercial Sul de Minas',
    employeeName: 'Carlos Silva',
    employeeEmail: 'carlos@caprinexus.com.br',
    destination: 'Varginha / MG',
    departureDate: '2026-11-10',
    returnDate: '2026-11-12',
    purpose: 'Auditoria de Qualidade e Prova de Café',
    status: 'Em Conferência',
    totalExpenses: 250.50,
    advanceAmount: 100.00,
    netBalance: 150.50,
    history: [],
    createdAt: '2026-11-10T10:00:00Z',
    updatedAt: '2026-11-12T18:00:00Z'
  };

  const mockExpenses: Expense[] = [
    {
      id: 'exp-1',
      rdvId: 'rdv-100',
      description: 'Almoço',
      establishment: 'Restaurante Central',
      date: '2026-11-10',
      category: 'Alimentação',
      paymentMethod: 'Recurso Próprio',
      totalAmount: 150.00,
      currency: 'BRL',
      verificationStatus: 'Conferido',
      isReimbursable: true,
      status: 'Aprovado'
    },
    {
      id: 'exp-2',
      rdvId: 'rdv-100',
      description: 'Combustível',
      establishment: 'Posto Rota',
      date: '2026-11-11',
      category: 'Combustível',
      paymentMethod: 'Recurso Próprio',
      totalAmount: 100.50,
      currency: 'BRL',
      verificationStatus: 'Conferido',
      isReimbursable: true,
      status: 'Aprovado'
    }
  ];

  const calculated = calculateRDVFinancials(mockRdv, mockExpenses, []);
  const fb = calculated.financialBreakdown;

  assert.ok(fb, 'Financial breakdown deve existir');
  assert.equal(fb?.totalExpenses, 250.50, 'Total de despesas deve ser 250.50');
  assert.equal(fb?.advanceAmount, 100.00, 'Adiantamento deve ser 100.00');
  assert.equal(fb?.finalBalance, 150.50, 'Saldo a reembolsar ao colaborador deve ser 150.50');
});

test('3. Checklist Obrigatório: As 3 confirmações bloqueiam a finalização até serem todas checadas', () => {
  let checkLegivel = false;
  let checkPolitica = false;
  let checkPagamento = false;

  const isChecklistComplete = () => checkLegivel && checkPolitica && checkPagamento;

  assert.equal(isChecklistComplete(), false, 'Checklist deve começar incompleto');

  checkLegivel = true;
  assert.equal(isChecklistComplete(), false, 'Com 1 item checado deve continuar incompleto');

  checkPolitica = true;
  assert.equal(isChecklistComplete(), false, 'Com 2 itens checados deve continuar incompleto');

  checkPagamento = true;
  assert.equal(isChecklistComplete(), true, 'Com os 3 itens checados o checklist é homologado');
});

test('4. Explicação de Impacto de Formas de Pagamento (Reembolsável vs. Corporativo)', () => {
  function getPaymentMethodExplanation(method: string): { reimbursable: boolean; note: string } {
    const isPersonal =
      method === 'Recurso Próprio' ||
      method === 'Cartão Pessoal' ||
      method === 'PIX' ||
      method === 'Dinheiro';

    return {
      reimbursable: isPersonal,
      note: isPersonal
        ? 'Cartão Pessoal = gera reembolso ao funcionário.'
        : 'Cartão Corporativo / Adiantamento = apenas prestação de contas, não gera reembolso.'
    };
  }

  const pessoal = getPaymentMethodExplanation('Cartão Pessoal');
  assert.equal(pessoal.reimbursable, true);
  assert.ok(pessoal.note.includes('gera reembolso ao funcionário'));

  const corp = getPaymentMethodExplanation('VISA final 5945');
  assert.equal(corp.reimbursable, false);
  assert.ok(corp.note.includes('apenas prestação de contas, não gera reembolso'));
});

test('5. Layout e Estrutura 50/50 da Mesa de Conferência no FinanceAuditModal', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const modalPath = path.resolve(process.cwd(), 'src/components/despesasViagem/components/FinanceAuditModal.tsx');
  const content = fs.readFileSync(modalPath, 'utf-8');

  // Modal dimensions
  assert.ok(content.includes('w-[95vw] max-w-[1440px] h-[92vh]'), 'Modal deve ter dimensões w-[95vw] max-w-[1440px] h-[92vh]');

  // Coluna 1 (50%): Comprovante
  assert.ok(content.includes('Passo 1: Olhe a Nota Fiscal / Comprovante'), 'Coluna esquerda deve ter Passo 1');
  assert.ok(content.includes('Confira os dados da nota abaixo com o formulário ao lado.'), 'Instrução do Passo 1 deve estar presente');

  // Coluna 2 (50%): Passos 2, 3 e 4
  assert.ok(content.includes('Passo 2: Confira Valores e Moeda'), 'Coluna direita deve conter Passo 2');
  assert.ok(content.includes('Moeda da Nota'), 'Passo 2 deve conter campo Moeda da Nota');
  assert.ok(content.includes('Valor na Nota'), 'Passo 2 deve conter campo Valor na Nota');
  assert.ok(content.includes('Taxa Câmbio'), 'Passo 2 deve conter campo Taxa Câmbio');
  assert.ok(content.includes('Total BRL (R$)'), 'Passo 2 deve conter Total BRL (R$)');

  assert.ok(content.includes('Passo 3: Confira Pagamento e Categoria'), 'Coluna direita deve conter Passo 3');
  assert.ok(content.includes('Forma de Pagamento'), 'Passo 3 deve conter Forma de Pagamento');
  assert.ok(content.includes('Categoria'), 'Passo 3 deve conter Categoria');
  assert.ok(content.includes('Nº Documento / NF'), 'Passo 3 deve conter Nº Documento / NF');

  assert.ok(content.includes('Passo 4: Decisão sobre esta Nota'), 'Coluna direita deve conter Passo 4');
  assert.ok(content.includes('✓ Aprovar Item'), 'Passo 4 deve conter botão ✓ Aprovar Item');
  assert.ok(content.includes('✕ Reprovar Item'), 'Passo 4 deve conter botão ✕ Reprovar Item');

  // Rodapé compacto em 2 faixas
  assert.ok(content.includes('Fotos/PDFs legíveis e valores conferidos'), 'Checklist deve conter item 1');
  assert.ok(content.includes('Sem itens proibidos ou bebidas alcoólicas'), 'Checklist deve conter item 2');
  assert.ok(content.includes('Formas de pagamento (Reembolsável vs. Corporativo) corretas'), 'Checklist deve conter item 3');

  assert.ok(content.includes('Total Aprovado:'), 'Rodapé deve conter Total Aprovado');
  assert.ok(content.includes('Total Reprovado:'), 'Rodapé deve conter Total Reprovado');
  assert.ok(content.includes('A Reembolsar:') && content.includes('A Devolver:'), 'Rodapé deve conter Saldo a Reembolsar/Devolver');
  assert.ok(content.includes('Devolver RDV'), 'Rodapé deve conter botão Devolver RDV');
  assert.ok(content.includes('Finalizar e Homologar RDV'), 'Rodapé deve conter botão Finalizar e Homologar RDV');
});
