import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  normalizeDateToYmd,
  getOverdue5W2HActions,
  isNcAc2RecordOverdue
} from '../src/services/ncAc2Data';
import { NcAc2Record } from '../src/types/ncAc2Types';

function makeRecord(overrides: Partial<NcAc2Record> = {}): NcAc2Record {
  return {
    id: 'ncac2-test-1',
    numRegistro: 'NC 99',
    titulo: 'Desvio de teste',
    tipo: 'NC',
    dataAbertura: '2026-12-15',
    emitente: 'QA',
    departamento: 'Qualidade e SGQ',
    origem: 'Interna',
    gravidade: 'Média',
    status: 'ABERTA',
    workflowStage: 'aberto',
    statusGeral: 'Aberto',
    descricaoDesvio: 'Descrição',
    acaoImediataContencao: 'Contenção',
    criadoEm: '2026-12-15T10:00:00.000Z',
    atualizadoEm: '2026-12-15T10:00:00.000Z',
    ...overrides
  } as NcAc2Record;
}

describe('NC/AC2 — Cálculo e Filtro de NCs Atrasadas', () => {
  const hoje = '2026-12-15';

  it('normaliza datas ISO, YYYY-MM-DD e DD/MM/YYYY e descarta textos livres', () => {
    expect(normalizeDateToYmd('2026-12-04')).toBe('2026-12-04');
    expect(normalizeDateToYmd('2026-12-08T18:30:00.000Z')).toBe('2026-12-08');
    expect(normalizeDateToYmd('04/12/2026')).toBe('2026-12-04');
    expect(normalizeDateToYmd('Atribuição da condução e investigação')).toBeNull();
    expect(normalizeDateToYmd('')).toBeNull();
    expect(normalizeDateToYmd(undefined)).toBeNull();
  });

  it('detecta NC aberta sem planos 5W2H como atrasada quando prazoEtapaAtual ou sla_deadline venceu', () => {
    const ncSem5W2H = makeRecord({
      prazoEtapaAtual: '2026-12-04',
      prazoInicial: '2026-12-04',
      sla_deadline: '2026-12-08T18:30:00.000Z',
      planos5W2H: []
    });
    expect(isNcAc2RecordOverdue(ncSem5W2H, hoje)).toBe(true);
  });

  it('detecta NC atrasada por prazo em formato brasileiro DD/MM/YYYY', () => {
    const ncBr = makeRecord({
      prazoEtapaAtual: '10/12/2026',
      planos5W2H: []
    });
    expect(isNcAc2RecordOverdue(ncBr, hoje)).toBe(true);
  });

  it('detecta ações 5W2H vencidas (não concluídas) inclusive em DD/MM/YYYY e ignora concluídas', () => {
    const ncAcaoVencida = makeRecord({
      prazoEtapaAtual: '2026-12-20',
      sla_deadline: '2026-12-20T18:00:00.000Z',
      planos5W2H: [
        { id: '1', what: 'Ação vencida', who: 'João', whenDeadline: '12/12/2026', status: 'Em Andamento' } as any,
        { id: '2', what: 'Ação concluída', who: 'Maria', whenDeadline: '2026-12-01', status: 'Concluído' } as any
      ]
    });
    expect(getOverdue5W2HActions(ncAcaoVencida, hoje)).toHaveLength(1);
    expect(isNcAc2RecordOverdue(ncAcaoVencida, hoje)).toBe(true);
  });

  it('não marca como atrasada uma NC aberta hoje dentro do prazo', () => {
    const ncNoPrazo = makeRecord({
      dataAbertura: '2026-12-15',
      criadoEm: new Date().toISOString(),
      prazoEtapaAtual: '2026-12-21',
      prazoInicial: '2026-12-21',
      sla_deadline: '2026-12-21T20:13:00.000Z',
      planos5W2H: []
    });
    expect(isNcAc2RecordOverdue(ncNoPrazo, hoje)).toBe(false);
  });

  it('exclui NCs encerradas ou canceladas mesmo com prazos passados', () => {
    const encerrada = makeRecord({
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      prazoEtapaAtual: '2026-12-01'
    });
    const cancelada = makeRecord({
      status: 'CANCELADA',
      prazoEtapaAtual: '2026-12-01'
    });
    expect(isNcAc2RecordOverdue(encerrada, hoje)).toBe(false);
    expect(isNcAc2RecordOverdue(cancelada, hoje)).toBe(false);
  });

  it('garante que Visão Geral e Lista Mestre usam a mesma função compartilhada isNcAc2RecordOverdue', () => {
    const visaoGeral = fs.readFileSync('src/components/nc_ac2/tabs/NcAc2VisaoGeralTab.tsx', 'utf8');
    const listaMestre = fs.readFileSync('src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx', 'utf8');
    expect(visaoGeral).toContain('isNcAc2RecordOverdue');
    expect(listaMestre).toContain('isNcAc2RecordOverdue');
  });
});
