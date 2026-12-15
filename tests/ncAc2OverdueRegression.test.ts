import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  normalizeDateToYmd,
  getOverdue5W2HActions,
  isNcAc2RecordOverdue,
  isRecordInEficaciaStage,
  getEficaciaDeadlineInfo,
  applyEficaciaInitialDeadline,
  applyEficaciaProrrogacao
} from '../src/services/ncAc2Data';
import {
  evaluateNcSlaGiroflexState,
  summarizeNcPendencies
} from '../src/components/nc_ac2/components/NcStatusGiroflex';
import { NcAc2Record } from '../src/types/ncAc2Types';

function makeRecord(overrides: Partial<NcAc2Record> = {}): NcAc2Record {
  return {
    id: 'ncac2-test-1',
    numRegistro: 'NC 99',
    titulo: 'Desvio operacional padrão',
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

  it('detecta NC aberta como atrasada exclusivamente pelo SLA em horas úteis estourado mesmo sem prazoEtapaAtual vencido', () => {
    const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
    const ncSlaEstourado = makeRecord({
      dataAbertura: tenDaysAgo.slice(0, 10),
      criadoEm: tenDaysAgo,
      prazoEtapaAtual: '2099-12-31',
      sla_deadline: '2099-12-31T18:00:00.000Z',
      planos5W2H: []
    });
    expect(isNcAc2RecordOverdue(ncSlaEstourado, hoje)).toBe(true);
    const ev = evaluateNcSlaGiroflexState(ncSlaEstourado);
    expect(ev.color).toBe('red');
    expect(ev.isOverdue).toBe(true);
  });

  it('avalia as 4 cores do Giroflex pelo SLA útil e não gira para encerradas/canceladas', () => {
    const nowIso = new Date().toISOString();
    const abertaNoPrazo = makeRecord({ status: 'ABERTA', workflowStage: 'aberto', criadoEm: nowIso, dataAbertura: nowIso.slice(0, 10), prazoEtapaAtual: '2099-12-31' });
    const emAndamento = makeRecord({ status: 'EM EXECUÇÃO', workflowStage: 'execucao', criadoEm: nowIso, dataAbertura: nowIso.slice(0, 10), prazoEtapaAtual: '2099-12-31' });
    const encerrada = makeRecord({ status: 'ENCERRADA', workflowStage: 'encerrada', criadoEm: '2026-01-01T10:00:00.000Z' });

    expect(evaluateNcSlaGiroflexState(abertaNoPrazo).color).toBe('emerald');
    expect(evaluateNcSlaGiroflexState(emAndamento).color).toBe('amber');
    expect(evaluateNcSlaGiroflexState(encerrada).color).toBe('closed');
    expect(evaluateNcSlaGiroflexState(encerrada).isClosed).toBe(true);

    const summary = summarizeNcPendencies([abertaNoPrazo, emAndamento, encerrada]);
    expect(summary.total).toBe(2);
    expect(summary.abertas).toBe(1);
    expect(summary.emAndamento).toBe(1);
    expect(summary.worstColor).toBe('amber');
  });

  it('desatrela Verificação da Eficácia das 48h úteis quando está dentro do prazo inicial de até 15 dias', () => {
    const fifteenDaysAgo = new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString();
    const todayYmd = new Date().toISOString().slice(0, 10);
    const ncEficacia = makeRecord({
      status: 'AGUARDANDO EFICÁCIA',
      workflowStage: 'validacao_eficacia',
      dataAbertura: fifteenDaysAgo.slice(0, 10),
      criadoEm: fifteenDaysAgo,
      eficacia: {
        status: 'Pendente',
        prazoDiasInicial: 15,
        prazoInicio: todayYmd
      }
    });

    expect(isRecordInEficaciaStage(ncEficacia)).toBe(true);
    expect(isNcAc2RecordOverdue(ncEficacia, todayYmd)).toBe(false);
    expect(evaluateNcSlaGiroflexState(ncEficacia).color).toBe('amber');
  });

  it('bloqueia prazo inicial da eficácia acima de 15 dias ou menor que 1 dia', () => {
    const nc = makeRecord({ status: 'AGUARDANDO EFICÁCIA', workflowStage: 'validacao_eficacia' });
    const acima15 = applyEficaciaInitialDeadline(nc, 16, '2026-12-15');
    const abaixo1 = applyEficaciaInitialDeadline(nc, 0, '2026-12-15');
    const valido15 = applyEficaciaInitialDeadline(nc, 15, '2026-12-15');

    expect(acima15.ok).toBe(false);
    expect(abaixo1.ok).toBe(false);
    expect(valido15.ok).toBe(true);
    if (valido15.ok) {
      expect(valido15.eficacia?.prazoLimiteAtual).toBe('2026-12-30');
    }
  });

  it('bloqueia prorrogação enquanto o prazo inicial está vigente e só libera após o vencimento com justificativa', () => {
    const ncVigente = makeRecord({
      status: 'AGUARDANDO EFICÁCIA',
      workflowStage: 'validacao_eficacia',
      eficacia: {
        status: 'Pendente',
        prazoDiasInicial: 15,
        prazoInicio: '2026-12-05',
        prazoLimiteAtual: '2026-12-20'
      }
    });

    // Enquanto vigente (2026-12-15 <= 2026-12-20), bloqueia prorrogação mesmo com justificativa
    expect(getEficaciaDeadlineInfo(ncVigente, '2026-12-15').podeProrrogar).toBe(false);
    const tentativaAntes = applyEficaciaProrrogacao(ncVigente, {
      diasProrrogados: 10,
      justificativa: 'Aguardando próximo lote de produção para validar eficácia.',
      usuario: 'Wesley Costa',
      hojeStr: '2026-12-15'
    });
    expect(tentativaAntes.ok).toBe(false);

    // Após o vencimento do prazo inicial (2026-12-21 > 2026-12-20), libera prorrogação de até +15d
    expect(getEficaciaDeadlineInfo(ncVigente, '2026-12-21').podeProrrogar).toBe(true);

    const semJust = applyEficaciaProrrogacao(ncVigente, {
      diasProrrogados: 10,
      justificativa: '',
      usuario: 'Wesley Costa',
      hojeStr: '2026-12-21'
    });
    expect(semJust.ok).toBe(false);

    const acimaLimite = applyEficaciaProrrogacao(ncVigente, {
      diasProrrogados: 16,
      justificativa: 'Aguardando próximo lote de produção para validar.',
      usuario: 'Wesley Costa',
      hojeStr: '2026-12-21'
    });
    expect(acimaLimite.ok).toBe(false);

    const valida = applyEficaciaProrrogacao(ncVigente, {
      diasProrrogados: 10,
      justificativa: 'Aguardando próximo lote de produção para validar eficácia.',
      usuario: 'Wesley Costa',
      hojeStr: '2026-12-21'
    });
    expect(valida.ok).toBe(true);
    if (valida.ok) {
      expect(valida.novoPrazoYmd).toBe('2026-12-31');
      expect(valida.eficacia?.alertaSupervisao).toBe(true);
      expect(valida.eficacia?.diasProrrogadosTotal).toBe(10);
      expect(valida.eficacia?.prorrogacoes).toHaveLength(1);

      // Bloqueia segunda prorrogação após uso da prorrogação pós-vencimento
      const ncJaProrrogada = { ...ncVigente, eficacia: valida.eficacia };
      expect(getEficaciaDeadlineInfo(ncJaProrrogada, '2026-12-22').podeProrrogar).toBe(false);
      const segundaTentativa = applyEficaciaProrrogacao(ncJaProrrogada, {
        diasProrrogados: 5,
        justificativa: 'Tentativa de nova prorrogação.',
        usuario: 'Wesley Costa',
        hojeStr: '2026-12-22'
      });
      expect(segundaTentativa.ok).toBe(false);
    }
  });

  it('marca atrasada e gira Giroflex em vermelho quando o prazo vigente da eficácia vence', () => {
    const vencida = makeRecord({
      status: 'AGUARDANDO EFICÁCIA',
      workflowStage: 'validacao_eficacia',
      eficacia: {
        status: 'Pendente',
        prazoDiasInicial: 10,
        prazoInicio: '2026-12-01',
        prazoLimiteAtual: '2026-12-11'
      }
    });
    expect(getEficaciaDeadlineInfo(vencida, '2026-12-15').isVencido).toBe(true);
    expect(isNcAc2RecordOverdue(vencida, '2026-12-15')).toBe(true);
    expect(evaluateNcSlaGiroflexState(vencida).color).toBe('red');
  });

  it('garante que Visão Geral e Lista Mestre usam isNcAc2RecordOverdue e que Giroflex fica acima do status', () => {
    const visaoGeral = fs.readFileSync('src/components/nc_ac2/tabs/NcAc2VisaoGeralTab.tsx', 'utf8');
    const listaMestre = fs.readFileSync('src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx', 'utf8');
    const sidebar = fs.readFileSync('src/components/Sidebar.tsx', 'utf8');
    const welcome = fs.readFileSync('src/components/WelcomeView.tsx', 'utf8');
    const moduleView = fs.readFileSync('src/components/nc_ac2/NcAc2ModuleView.tsx', 'utf8');

    expect(visaoGeral).toContain('isNcAc2RecordOverdue');
    expect(listaMestre).toContain('isNcAc2RecordOverdue');
    expect(listaMestre).toContain('flex-col items-center gap-1');
    expect(listaMestre).toContain('<NcStatusGiroflex record={rec} beaconOnly />');
    expect(sidebar).toContain('useNcPendencySummary');
    expect(welcome).toContain('useNcPendencySummary');
    expect(moduleView).toContain('summarizeNcPendencies');
  });
});
