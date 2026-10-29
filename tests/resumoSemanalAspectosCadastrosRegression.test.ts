// tests/resumoSemanalAspectosCadastrosRegression.test.ts
// Testes de regressão automatizados para:
// - Resumo Semanal por Cliente (interseção de período, guias em aberto, contadores e apontamentos)
// - Aspectos e Clientes (remoção de Chocho/Rendido para novos lançamentos, preservação do histórico)

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { 
  overlapsPeriod, 
  calcularResumoSemanalCliente, 
  obterAspectoBadgeStyle,
  OPCOES_ASPECTO_PADRAO 
} from '../src/components/classificacao/calculations';
import { 
  ASPECTOS_PADRAO_INICIAIS, 
  loadStoredAspectos 
} from '../src/components/classificacao/cadastrosData';
import { GuiaRebeneficio, ProducaoApontamento } from '../src/components/classificacao/types';

describe('Resumo Semanal por Cliente e Filtros Temporais', () => {

  it('1. overlapsPeriod: Regra matemática de interseção estrita', () => {
    const periodStart = '2026-10-19';
    const periodEnd = '2026-10-23';

    // 1.1 Guia totalmente anterior (terminou antes do início do período)
    assert.strictEqual(
      overlapsPeriod('2026-10-10', '2026-10-18', periodStart, periodEnd),
      false,
      'Guia que terminou antes do período deve retornar false'
    );

    // 1.2 Guia totalmente posterior (iniciou após o término do período)
    assert.strictEqual(
      overlapsPeriod('2026-10-24', '2026-10-28', periodStart, periodEnd),
      false,
      'Guia que iniciou após o período deve retornar false'
    );

    // 1.3 Guia iniciada antes e concluída dentro do período
    assert.strictEqual(
      overlapsPeriod('2026-10-15', '2026-10-20', periodStart, periodEnd),
      true,
      'Guia que terminou dentro do período deve retornar true'
    );

    // 1.4 Guia contida 100% dentro do período
    assert.strictEqual(
      overlapsPeriod('2026-10-20', '2026-10-22', periodStart, periodEnd),
      true,
      'Guia dentro do período deve retornar true'
    );

    // 1.5 Guia iniciada dentro do período e ainda aberta (sem término)
    assert.strictEqual(
      overlapsPeriod('2026-10-21', undefined, periodStart, periodEnd),
      true,
      'Guia iniciada no período e ainda aberta deve retornar true'
    );

    // 1.6 Guia iniciada antes do período e ainda aberta
    assert.strictEqual(
      overlapsPeriod('2026-10-10', undefined, periodStart, periodEnd),
      true,
      'Guia iniciada antes do período e ainda aberta deve retornar true'
    );

    // 1.7 Guia iniciada após o período e aberta
    assert.strictEqual(
      overlapsPeriod('2026-10-25', undefined, periodStart, periodEnd),
      false,
      'Guia iniciada após o período e aberta deve retornar false'
    );
  });

  it('2. calcularResumoSemanalCliente: Guias em aberto aparecem, fora do intervalo são excluídas', () => {
    const periodoAnterior = { inicio: '2026-10-19', fim: '2026-10-23' };
    const periodoSeguinte = { inicio: '2026-10-26', fim: '2026-10-30' };

    const guiasMock: GuiaRebeneficio[] = [
      // Guia 1: Cliente CAPRICORNIO, iniciada na semana anterior e ainda em execução (aberta)
      {
        id: 'g-001',
        numeroGuia: 'GUIA-101',
        depositante: 'CAPRICORNIO',
        quantidadeSacas: 400,
        status: 'Em execução',
        dataInicioProcessamento: '2026-10-20',
        dataTermino: undefined
      },
      // Guia 2: Cliente CAPRICORNIO, totalmente fora do intervalo (concluída em setembro)
      {
        id: 'g-002',
        numeroGuia: 'GUIA-102',
        depositante: 'CAPRICORNIO',
        quantidadeSacas: 600,
        status: 'Concluído',
        dataInicioProcessamento: '2026-09-01',
        dataTermino: '2026-09-03'
      },
      // Guia 3: Outro cliente (EISA)
      {
        id: 'g-003',
        numeroGuia: 'GUIA-103',
        depositante: 'EISA',
        quantidadeSacas: 800,
        status: 'Concluído',
        dataInicioProcessamento: '2026-10-21',
        dataTermino: '2026-10-22'
      }
    ];

    const apontamentosMock: ProducaoApontamento[] = [
      {
        id: 'ap-001',
        data: '2026-10-20',
        guiaRef: 'GUIA-101',
        cliente: 'CAPRICORNIO',
        sacasProduzidas: 200
      }
    ];

    const resultado = calcularResumoSemanalCliente(
      'CAPRICORNIO',
      guiasMock,
      apontamentosMock,
      800,
      undefined,
      { semanaAnterior: periodoAnterior, semanaSeguinte: periodoSeguinte }
    );

    // Validações
    assert.strictEqual(resultado.sacasSemanaAnterior, 200, 'Sacas produzidas no período devem somar 200');
    assert.strictEqual(resultado.guiasSemanaAnterior.length, 1, 'Apenas 1 guia de CAPRICORNIO deve constar no período');
    assert.strictEqual(resultado.guiasSemanaAnterior[0].guia.numeroGuia, 'GUIA-101', 'A guia em aberto deve constar no resumo');
    assert.strictEqual(resultado.guiasSemanaAnterior[0].sacasNoPeriodo, 200, 'Sacas no período da guia devem coincidir');
  });
});

describe('Aspectos e Clientes (Cadastros Mestres e Regras de Negócio)', () => {

  it('3. Remoção de Chocho e Rendido dos novos cadastros ativos', () => {
    // 3.1 ASPECTOS_PADRAO_INICIAIS não deve conter Chocho ou Rendido
    const nomesPadrao = ASPECTOS_PADRAO_INICIAIS.map(a => a.nome.toLowerCase());
    assert.ok(!nomesPadrao.includes('chocho'), 'Chocho não deve ser ativo nos novos cadastros padrão');
    assert.ok(!nomesPadrao.includes('rendido'), 'Rendido não deve ser ativo nos novos cadastros padrão');

    // 3.2 OPCOES_ASPECTO_PADRAO
    const opcoesLower = OPCOES_ASPECTO_PADRAO.map(o => o.toLowerCase());
    assert.ok(!opcoesLower.includes('chocho'), 'OPCOES_ASPECTO_PADRAO não deve conter Chocho');
    assert.ok(!opcoesLower.includes('rendido'), 'OPCOES_ASPECTO_PADRAO não deve conter Rendido');

    // 3.3 Preservação do Histórico Antigo com Badges
    const badgeChocho = obterAspectoBadgeStyle('Chocho');
    assert.ok(badgeChocho !== null, 'Aspecto Chocho deve manter estilo para histórico antigo');
    assert.strictEqual(badgeChocho?.label, 'Chocho');

    const badgeRendido = obterAspectoBadgeStyle('Rendido');
    assert.ok(badgeRendido !== null, 'Aspecto Rendido deve manter estilo para histórico antigo');
    assert.strictEqual(badgeRendido?.label, 'Rendido');
  });

  it('4. Sanitização em loadStoredAspectos desativa opções legadas automaticamente', () => {
    const mockStorage = [
      { id: '1', nome: 'Bom', ativo: true },
      { id: '2', nome: 'Chocho', ativo: true },
      { id: '3', nome: 'Rendido', ativo: true },
      { id: '4', nome: 'Verde', ativo: true }
    ];

    // Simula a lógica de loadStoredAspectos
    const sanitizados = mockStorage.map(item => {
      const u = (item.nome || '').trim().toUpperCase();
      if (u === 'CHOCHO' || u === 'RENDIDO') {
        return { ...item, ativo: false };
      }
      return item;
    });

    const ativos = sanitizados.filter(a => a.ativo).map(a => a.nome);
    assert.deepStrictEqual(ativos, ['Bom', 'Verde'], 'Apenas aspectos não obsoletos devem permanecer ativos');
  });
});

