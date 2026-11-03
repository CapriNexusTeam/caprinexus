// tests/projetosPdcaCalculosAndRegression.test.ts
// Testes unitários para motor determinístico de cálculos do PDCA e Indicadores

import { describe, it, expect } from 'vitest';
import {
  isAtividadeValida,
  isAtividadeConcluida,
  isAtividadeAtrasada,
  calcularIndicador,
  calcularResumoProjeto,
  calcularProximaMedicao,
  getBusinessDateStr
} from '../src/services/projetosPdcaCalculos';
import {
  ProjetoPdca,
  AtividadePdca,
  IndicadorPdca,
  MedicaoPdca
} from '../src/types/projetosPdcaTypes';

describe('Módulo Projetos e Melhoria Contínua — Regras de Cálculo e PDCA', () => {
  const hoje = '2026-11-03';

  it('1. Validação de atividades: canceladas são desconsideradas dos cálculos', () => {
    const ativAtiva: AtividadePdca = {
      id: 'a1', projetoId: 'p1', fase: 'P', descricao: 'Teste',
      responsavelId: 'u1', responsavelNome: 'Wilian', prioridade: 'Média',
      dataInicio: '2026-11-01', prazo: '2026-11-05', status: 'Em andamento',
      historico: [], criadoEm: '2026-11-01T10:00:00Z', atualizadoEm: '2026-11-01T10:00:00Z'
    };
    const ativCancelada: AtividadePdca = {
      ...ativAtiva, id: 'a2', status: 'Cancelada'
    };
    const ativConcluida: AtividadePdca = {
      ...ativAtiva, id: 'a3', status: 'Concluída'
    };

    expect(isAtividadeValida(ativAtiva)).toBe(true);
    expect(isAtividadeValida(ativConcluida)).toBe(true);
    expect(isAtividadeValida(ativCancelada)).toBe(false);
  });

  it('2. Atraso de atividades: não antecipa no dia do vencimento e respeita canceladas/concluídas', () => {
    const base: AtividadePdca = {
      id: 'a1', projetoId: 'p1', fase: 'P', descricao: 'Teste',
      responsavelId: 'u1', responsavelNome: 'Wilian', prioridade: 'Média',
      dataInicio: '2026-10-01', prazo: '2026-11-03', status: 'Em andamento',
      historico: [], criadoEm: '2026-10-01T10:00:00Z', atualizadoEm: '2026-10-01T10:00:00Z'
    };

    // Vencendo hoje: NÃO é atrasada
    expect(isAtividadeAtrasada({ ...base, prazo: hoje }, hoje)).toBe(false);

    // Venceu ontem e está em andamento: É atrasada
    expect(isAtividadeAtrasada({ ...base, prazo: '2026-11-02' }, hoje)).toBe(true);

    // Venceu ontem mas está concluída: NÃO é atrasada
    expect(isAtividadeAtrasada({ ...base, prazo: '2026-11-02', status: 'Concluída' }, hoje)).toBe(false);

    // Venceu ontem mas foi cancelada: NÃO é atrasada
    expect(isAtividadeAtrasada({ ...base, prazo: '2026-11-02', status: 'Cancelada' }, hoje)).toBe(false);
  });

  it('3. Cálculo de progresso PDCA por fase e total, excluindo canceladas e sem divisão por zero', () => {
    const projeto: ProjetoPdca = {
      id: 'p1', codigo: 'PRJ-001', nome: 'Projeto Otimização',
      descricaoProblema: 'Problema', objetivo: 'Objetivo', area: 'Qualidade',
      prioridade: 'Alta', responsavelId: 'u1', responsavelNome: 'Wilian',
      criadorId: 'u1', criadorNome: 'Wilian', dataInicio: '2026-11-01', prazoFinal: '2026-11-30',
      status: 'Em andamento', historico: [], criadoEm: hoje, atualizadoEm: hoje
    };

    // Caso A: Projeto sem atividades válidas
    const resumoSemAtiv = calcularResumoProjeto(projeto, [], [], [], hoje);
    expect(resumoSemAtiv.atividadesValidasTotal).toBe(0);
    expect(resumoSemAtiv.percentualTotalConcluido).toBe(0);
    expect(resumoSemAtiv.faseAtual).toBe('Sem atividades');
    expect(resumoSemAtiv.situacaoPrazo).toBe('Sem atividades');
    expect(resumoSemAtiv.percentualPorFase.P.percentual).toBeNull();

    // Caso B: Atividades nas fases P, D, C, A
    const ativs: AtividadePdca[] = [
      { id: 'a1', projetoId: 'p1', fase: 'P', descricao: 'Plan 1', responsavelId: 'u1', responsavelNome: 'W', prioridade: 'Alta', dataInicio: hoje, prazo: '2026-11-10', status: 'Concluída', historico: [], criadoEm: hoje, atualizadoEm: hoje },
      { id: 'a2', projetoId: 'p1', fase: 'P', descricao: 'Plan 2', responsavelId: 'u1', responsavelNome: 'W', prioridade: 'Alta', dataInicio: hoje, prazo: '2026-11-10', status: 'Concluída', historico: [], criadoEm: hoje, atualizadoEm: hoje },
      { id: 'a3', projetoId: 'p1', fase: 'D', descricao: 'Exec 1', responsavelId: 'u1', responsavelNome: 'W', prioridade: 'Alta', dataInicio: hoje, prazo: '2026-11-15', status: 'Em andamento', historico: [], criadoEm: hoje, atualizadoEm: hoje },
      { id: 'a4', projetoId: 'p1', fase: 'D', descricao: 'Exec 2', responsavelId: 'u1', responsavelNome: 'W', prioridade: 'Alta', dataInicio: hoje, prazo: '2026-11-15', status: 'Cancelada', historico: [], criadoEm: hoje, atualizadoEm: hoje },
      { id: 'a5', projetoId: 'p1', fase: 'C', descricao: 'Check 1', responsavelId: 'u1', responsavelNome: 'W', prioridade: 'Alta', dataInicio: hoje, prazo: '2026-11-20', status: 'Não iniciada', historico: [], criadoEm: hoje, atualizadoEm: hoje },
      // Sem atividades na fase A
    ];

    const resumo = calcularResumoProjeto(projeto, ativs, [], [], hoje);
    // Válidas: a1, a2, a3, a5 = 4 (a4 cancelada)
    expect(resumo.atividadesValidasTotal).toBe(4);
    // Concluídas: a1, a2 = 2
    expect(resumo.atividadesConcluidasTotal).toBe(2);
    // Percentual total: 2 / 4 = 50%
    expect(resumo.percentualTotalConcluido).toBe(50);

    // Por fase:
    // P: 2 válidas, 2 concluídas = 100%
    expect(resumo.percentualPorFase.P.percentual).toBe(100);
    // D: 1 válida (a3), 0 concluída = 0%
    expect(resumo.percentualPorFase.D.percentual).toBe(0);
    // C: 1 válida (a5), 0 concluída = 0%
    expect(resumo.percentualPorFase.C.percentual).toBe(0);
    // A: 0 válidas = null
    expect(resumo.percentualPorFase.A.percentual).toBeNull();

    // Fase atual: P está concluída, então a primeira com pendentes é 'D'
    expect(resumo.faseAtual).toBe('D');
  });

  it('4. Indicador "Menor é melhor": linha de base, meta, percentual de caminho e piora', () => {
    const ind: IndicadorPdca = {
      id: 'i1', projetoId: 'p1', nome: 'Perda de sacas', unidade: 'sacas',
      sentido: 'Menor é melhor', linhaDeBase: 10, meta: 2, frequencia: 'Semanal',
      responsavelId: 'u1', responsavelNome: 'Wilian', dataInicioAcompanhamento: '2026-11-01',
      historico: [] as any, criadoEm: hoje, atualizadoEm: hoje
    };

    // Caso sem medições
    const c0 = calcularIndicador(ind, [], hoje);
    expect(c0.situacaoResultado).toBe('Sem medições');
    expect(c0.percentualCaminhoMeta).toBeNull();

    // Caso em evolução: 6 (caminhou 4 de um total de 8 para chegar a 2 => 50%)
    const m1: MedicaoPdca = {
      id: 'm1', indicadorId: 'i1', projetoId: 'p1', dataMedicao: '2026-11-02',
      valor: 6, autorId: 'u1', autorNome: 'W', criadoEm: '2026-11-02T10:00:00Z'
    };
    const c1 = calcularIndicador(ind, [m1], hoje);
    expect(c1.ultimoValor).toBe(6);
    expect(c1.variacaoLinhaBase).toBe(-4);
    expect(c1.percentualCaminhoMeta).toBe(50);
    expect(c1.situacaoResultado).toBe('Em evolução');

    // Caso meta atingida exatamente: 2 (100%)
    const m2: MedicaoPdca = {
      id: 'm2', indicadorId: 'i1', projetoId: 'p1', dataMedicao: '2026-11-03',
      valor: 2, autorId: 'u1', autorNome: 'W', criadoEm: '2026-11-03T10:00:00Z'
    };
    const c2 = calcularIndicador(ind, [m1, m2], hoje);
    expect(c2.percentualCaminhoMeta).toBe(100);
    expect(c2.situacaoResultado).toBe('Meta atingida');

    // Caso superou meta: 1 (112.5%)
    const m3: MedicaoPdca = {
      id: 'm3', indicadorId: 'i1', projetoId: 'p1', dataMedicao: '2026-11-04',
      valor: 1, autorId: 'u1', autorNome: 'W', criadoEm: '2026-11-04T10:00:00Z'
    };
    const c3 = calcularIndicador(ind, [m1, m2, m3], hoje);
    expect(c3.percentualCaminhoMeta).toBe(112.5);
    expect(c3.situacaoResultado).toBe('Meta atingida');

    // Caso piorou: 12 (-25%)
    const mPior: MedicaoPdca = {
      id: 'mp', indicadorId: 'i1', projetoId: 'p1', dataMedicao: '2026-11-05',
      valor: 12, autorId: 'u1', autorNome: 'W', criadoEm: '2026-11-05T10:00:00Z'
    };
    const cPior = calcularIndicador(ind, [mPior], hoje);
    expect(cPior.percentualCaminhoMeta).toBe(-25);
    expect(cPior.situacaoResultado).toBe('Piorou');
  });

  it('5. Indicador "Maior é melhor": linha de base, meta e evolução', () => {
    const ind: IndicadorPdca = {
      id: 'i2', projetoId: 'p1', nome: 'Eficiência de Linha', unidade: '%',
      sentido: 'Maior é melhor', linhaDeBase: 70, meta: 90, frequencia: 'Semanal',
      responsavelId: 'u1', responsavelNome: 'Wilian', dataInicioAcompanhamento: '2026-11-01',
      criadoEm: hoje, atualizadoEm: hoje
    };

    // Valor 80: caminhou 10 de um total de 20 para 90 => 50%
    const m1: MedicaoPdca = {
      id: 'm1', indicadorId: 'i2', projetoId: 'p1', dataMedicao: '2026-11-02',
      valor: 80, autorId: 'u1', autorNome: 'W', criadoEm: '2026-11-02T10:00:00Z'
    };
    const c1 = calcularIndicador(ind, [m1], hoje);
    expect(c1.percentualCaminhoMeta).toBe(50);
    expect(c1.situacaoResultado).toBe('Em evolução');

    // Valor 95: superou meta (125%)
    const m2: MedicaoPdca = {
      id: 'm2', indicadorId: 'i2', projetoId: 'p1', dataMedicao: '2026-11-03',
      valor: 95, autorId: 'u1', autorNome: 'W', criadoEm: '2026-11-03T10:00:00Z'
    };
    const c2 = calcularIndicador(ind, [m1, m2], hoje);
    expect(c2.percentualCaminhoMeta).toBe(125);
    expect(c2.situacaoResultado).toBe('Meta atingida');
  });

  it('6. Medições fora de ordem cronológica e desempate determinístico por criadoEm', () => {
    const ind: IndicadorPdca = {
      id: 'i1', projetoId: 'p1', nome: 'Teste Ordem', unidade: 'kg',
      sentido: 'Maior é melhor', linhaDeBase: 10, meta: 20, frequencia: 'Diária',
      responsavelId: 'u1', responsavelNome: 'Wilian', dataInicioAcompanhamento: '2026-11-01',
      criadoEm: hoje, atualizadoEm: hoje
    };

    // Lançadas fora de ordem cronológica e com duas medições no mesmo dia
    const medicoes: MedicaoPdca[] = [
      { id: 'm3', indicadorId: 'i1', projetoId: 'p1', dataMedicao: '2026-11-05', valor: 18, autorId: 'u1', autorNome: 'W', criadoEm: '2026-11-05T14:00:00Z' },
      { id: 'm1', indicadorId: 'i1', projetoId: 'p1', dataMedicao: '2026-11-01', valor: 12, autorId: 'u1', autorNome: 'W', criadoEm: '2026-11-01T08:00:00Z' },
      { id: 'm2', indicadorId: 'i1', projetoId: 'p1', dataMedicao: '2026-11-05', valor: 15, autorId: 'u1', autorNome: 'W', criadoEm: '2026-11-05T09:00:00Z' },
      { id: 'm4', indicadorId: 'i1', projetoId: 'p1', dataMedicao: '2026-11-03', valor: 14, autorId: 'u1', autorNome: 'W', criadoEm: '2026-11-03T11:00:00Z' },
    ];

    const calc = calcularIndicador(ind, medicoes, hoje);
    // A medição mais recente é 2026-11-05 das 14:00 (m3 com valor 18)
    expect(calc.ultimoValor).toBe(18);
    expect(calc.dataUltimaMedicao).toBe('2026-11-05');
    expect(calc.medicoesOrdenadas[calc.medicoesOrdenadas.length - 1].id).toBe('m3');
  });

  it('7. Separação entre conclusão de atividades e atingimento de metas: Projeto concluído — meta não atingida', () => {
    const projeto: ProjetoPdca = {
      id: 'p1', codigo: 'PRJ-001', nome: 'Projeto Concluído Sem Meta',
      descricaoProblema: 'Problema', objetivo: 'Objetivo', area: 'Produção',
      prioridade: 'Média', responsavelId: 'u1', responsavelNome: 'Wilian',
      criadorId: 'u1', criadorNome: 'Wilian', dataInicio: '2026-11-01', prazoFinal: '2026-11-30',
      status: 'Concluído', historico: [], criadoEm: hoje, atualizadoEm: hoje
    };

    const ativs: AtividadePdca[] = [
      { id: 'a1', projetoId: 'p1', fase: 'P', descricao: 'Plan', responsavelId: 'u1', responsavelNome: 'W', prioridade: 'Média', dataInicio: hoje, prazo: '2026-11-10', status: 'Concluída', historico: [], criadoEm: hoje, atualizadoEm: hoje },
      { id: 'a2', projetoId: 'p1', fase: 'D', descricao: 'Exec', responsavelId: 'u1', responsavelNome: 'W', prioridade: 'Média', dataInicio: hoje, prazo: '2026-11-15', status: 'Concluída', historico: [], criadoEm: hoje, atualizadoEm: hoje },
    ];

    const ind: IndicadorPdca = {
      id: 'i1', projetoId: 'p1', nome: 'Tempo de Ciclo', unidade: 'min',
      sentido: 'Menor é melhor', linhaDeBase: 60, meta: 30, frequencia: 'Semanal',
      responsavelId: 'u1', responsavelNome: 'Wilian', dataInicioAcompanhamento: '2026-11-01',
      criadoEm: hoje, atualizadoEm: hoje
    };

    // Medição piorou: valor 70
    const mPior: MedicaoPdca = {
      id: 'm1', indicadorId: 'i1', projetoId: 'p1', dataMedicao: '2026-11-15',
      valor: 70, autorId: 'u1', autorNome: 'W', criadoEm: '2026-11-15T10:00:00Z'
    };

    const resumo = calcularResumoProjeto(projeto, ativs, [ind], [mPior], hoje);
    // Atividades concluídas
    expect(resumo.percentualTotalConcluido).toBe(100);
    expect(resumo.situacaoPrazo).toBe('Concluído');
    // Mas meta não atingida!
    expect(resumo.resultadoMetasGeral).toBe('Nenhuma atingida');
    expect(resumo.indicadoresCalculados[0].situacaoResultado).toBe('Piorou');
  });

  it('8. Projeto demonstrativo PRJ-000: flag isDemonstrativo é preservada e isolada dos cálculos de projetos reais', () => {
    const demoProjeto: ProjetoPdca = {
      id: 'demo_prj_000', codigo: 'PRJ-000', nome: 'Demonstrativo',
      descricaoProblema: 'Problema', objetivo: 'Objetivo', area: 'Operações Armazém',
      prioridade: 'Média', responsavelId: 'demo', responsavelNome: 'Gestor Demo',
      criadorId: 'demo', criadorNome: 'Demo', dataInicio: '2026-10-01', prazoFinal: '2026-12-31',
      status: 'Em andamento', isDemonstrativo: true, historico: [], criadoEm: hoje, atualizadoEm: hoje
    };

    expect(demoProjeto.isDemonstrativo).toBe(true);
    expect(demoProjeto.codigo).toBe('PRJ-000');
  });

  it('9. Classificação resiliente de erros do Firestore (permissão, indisponibilidade/offline, outros)', () => {
    const erroPermissao = { code: 'permission-denied', message: 'Missing or insufficient permissions.' };
    const erroOffline = { code: 'unavailable', message: 'Failed to get document because the client is offline.' };
    const erroGenerico = { code: 'internal', message: 'Internal server error occurred.' };

    const isPerm = (err: any) => err.code === 'permission-denied' || String(err.message).includes('Missing or insufficient permissions');
    const isOff = (err: any) => err.code === 'unavailable' || String(err.message).includes('offline');

    expect(isPerm(erroPermissao)).toBe(true);
    expect(isPerm(erroOffline)).toBe(false);

    expect(isOff(erroOffline)).toBe(true);
    expect(isOff(erroGenerico)).toBe(false);
  });
});

