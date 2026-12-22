import { describe, it, expect } from 'vitest';
import {
  buildEficaciaNotificationEmail,
  extractSuggestedEficaciaEmails,
  getEficaciaDeadlineInfo,
  getNcEficaciaAlerts
} from '../src/services/ncAc2Data';
import type { NcAc2Record } from '../src/types/ncAc2Types';

function makeNc(overrides: Partial<NcAc2Record>): NcAc2Record {
  return {
    id: 'nc-1',
    numRegistro: 'NC 45',
    titulo: 'Coleta de imagens fotográficas',
    tipo: 'NC',
    dataAbertura: '2026-12-12',
    dataOcorrido: '2026-12-12',
    emitente: 'Qualidade',
    setorDestino: 'Rebenefício',
    departamento: 'Rebenefício',
    gravidade: 'Média',
    origem: 'Interno',
    descricaoDesvio: 'Descrição padrão',
    disposicao: 'Correção Imediata',
    acaoImediataContencao: 'Contenção aplicada',
    nivel: 'INTERMEDIÁRIA',
    ishikawa: {
      metodo: [],
      maquina: [],
      maoDeObra: [],
      material: [],
      medicao: [],
      meioAmbiente: [],
      causaRaizConclusiva: '',
      cincoPorques: { p1: '', r1: '', p2: '', r2: '', p3: '', r3: '', p4: '', r4: '', p5: '', r5: '', causaRaizFinal: '' }
    },
    fmea: [],
    planos5W2H: [],
    eficacia: {
      status: 'Pendente',
      prazoDiasInicial: 15,
      prazoInicio: '2026-12-12',
      prazoLimiteAtual: '2026-12-27'
    },
    status: 'AGUARDANDO EFICÁCIA',
    workflowStage: 'validacao_eficacia',
    criadoEm: '2026-12-12T10:00:00.000Z',
    atualizadoEm: '2026-12-12T10:00:00.000Z',
    criadoPor: 'Qualidade',
    ...overrides
  };
}

describe('Alerta na Home e Notificação por E-mail da Verificação da Eficácia', () => {
  it('calcula dias restantes, vencimento e lista alertas ordenados para Home', () => {
    const hoje = '2026-12-22';

    const ncNoPrazo5Dias = makeNc({
      id: 'nc-45',
      numRegistro: 'NC 45',
      titulo: 'Prazo 27/12/2026',
      eficacia: { status: 'Pendente', prazoDiasInicial: 15, prazoInicio: '2026-12-12', prazoLimiteAtual: '2026-12-27' }
    });
    const ncVencida = makeNc({
      id: 'nc-40',
      numRegistro: 'NC 40',
      titulo: 'Eficácia vencida',
      eficacia: { status: 'Pendente', prazoDiasInicial: 5, prazoInicio: '2026-12-14', prazoLimiteAtual: '2026-12-19' }
    });
    const ncDistante = makeNc({
      id: 'nc-47',
      numRegistro: 'NC 47',
      titulo: 'Prazo distante',
      eficacia: { status: 'Pendente', prazoDiasInicial: 15, prazoInicio: '2026-12-21', prazoLimiteAtual: '2027-01-05' }
    });
    const ncEncerrada = makeNc({
      id: 'nc-35',
      numRegistro: 'NC 35',
      status: 'ENCERRADA',
      workflowStage: 'encerrada'
    });
    const ncTeste = makeNc({
      id: 'nc-test',
      numRegistro: 'NC TEST-9999',
      titulo: '[TESTE-QA] Não deve aparecer'
    });

    const info45 = getEficaciaDeadlineInfo(ncNoPrazo5Dias, hoje);
    expect(info45.diasRestantes).toBe(5);
    expect(info45.isVencido).toBe(false);

    const info40 = getEficaciaDeadlineInfo(ncVencida, hoje);
    expect(info40.diasRestantes).toBe(-3);
    expect(info40.isVencido).toBe(true);

    const alerts = getNcEficaciaAlerts([ncNoPrazo5Dias, ncVencida, ncDistante, ncEncerrada, ncTeste], hoje, 5);
    expect(alerts.map(a => a.numRegistro)).toEqual(['NC 40', 'NC 45']);
    expect(alerts[0].isVencido).toBe(true);
    expect(alerts[0].prazoLimiteAtualBr).toBe('19/12/2026');
    expect(alerts[1].diasRestantes).toBe(5);
    expect(alerts[1].prazoLimiteAtualBr).toBe('27/12/2026');
  });

  it('monta mailto: codificado e copyText escapando caracteres especiais', () => {
    const nc = makeNc({
      numRegistro: 'NC 45',
      titulo: 'Ajuste P&D / 100% Linha #1',
      setorDestino: 'Classificação e Qualidade',
      responsavelEtapaAtual: 'Wesley Costa'
    });
    const deadlineInfo = getEficaciaDeadlineInfo(nc, '2026-12-22');

    const payload = buildEficaciaNotificationEmail({
      record: nc,
      deadlineInfo,
      recipients: 'wesley@capricorniocoffees.com.br; qualidade@capricorniocoffees.com.br',
      systemUrl: 'http://127.0.0.1:3000/'
    });

    expect(payload.recipients).toBe('wesley@capricorniocoffees.com.br,qualidade@capricorniocoffees.com.br');
    expect(payload.subject).toContain('NC 45');
    expect(payload.subject).toContain('27/12/2026');
    expect(payload.body).toContain('5 dia(s) restante(s)');
    expect(payload.body).toContain('http://127.0.0.1:3000/#/nc_ac2');

    // mailto: deve codificar caracteres especiais (&, %, #, espaços e quebras de linha)
    expect(payload.mailtoHref.startsWith('mailto:wesley%40capricorniocoffees.com.br,qualidade%40capricorniocoffees.com.br?subject=')).toBe(true);
    const queryPart = payload.mailtoHref.split('?')[1] || '';
    expect(queryPart).not.toContain('\n');
    expect(queryPart).toContain(encodeURIComponent('P&D / 100% Linha #1'));
    expect(payload.copyText).toContain('Assunto: [Caprinexus] Verificação da Eficácia - NC 45');

    // Outlook Web deeplink (office.com e live.com) respeitando limite de URL
    expect(payload.outlookWebUrl.startsWith('https://outlook.office.com/mail/deeplink/compose?to=')).toBe(true);
    expect(payload.outlookWebUrl).toContain('subject=');
    expect(payload.outlookWebUrl).toContain('body=');
    expect(payload.outlookWebUrl.length).toBeLessThanOrEqual(1950);

    const livePayload = buildEficaciaNotificationEmail({
      record: nc,
      deadlineInfo,
      recipients: 'wesley@capricorniocoffees.com.br',
      customBody: 'Linha muito longa '.repeat(250),
      outlookWebHost: 'live'
    });
    expect(livePayload.outlookWebUrl.startsWith('https://outlook.live.com/mail/0/deeplink/compose?to=')).toBe(true);
    expect(livePayload.outlookWebUrl.length).toBeLessThanOrEqual(1950);
    expect(livePayload.outlookWebUrl.endsWith('...')).toBe(true);
  });

  it('extrai e-mails sugeridos sem duplicidades', () => {
    const nc = makeNc({
      opened_by_user_id: 'wesley@capricorniocoffees.com.br',
      eficacia: {
        status: 'Pendente',
        responsavelEmail: 'qualidade@capricorniocoffees.com.br, WESLEY@capricorniocoffees.com.br'
      } as any
    });
    expect(extractSuggestedEficaciaEmails(nc)).toBe(
      'wesley@capricorniocoffees.com.br, qualidade@capricorniocoffees.com.br'
    );
  });
});
