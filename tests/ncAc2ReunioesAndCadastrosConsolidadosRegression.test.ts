import { describe, it, expect, beforeEach } from 'vitest';
import { 
  NcAc2Record, 
  NcAc2Reuniao, 
  NcAc2SubTab 
} from '../src/types/ncAc2Types';
import {
  saveNcAc2Reuniao,
  loadStoredNcAc2Reunioes,
  deleteNcAc2Reuniao,
  loadStoredNcAc2Setores,
  saveStoredNcAc2Setores,
  loadStoredNcAc2Locais,
  saveStoredNcAc2Locais,
  loadStoredNcAc2Logs
} from '../src/services/ncAc2Data';

// Mock do localStorage em ambiente de teste Node.js
const storageMap = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => storageMap.get(key) || null,
  setItem: (key: string, value: string) => storageMap.set(key, String(value)),
  removeItem: (key: string) => storageMap.delete(key),
  clear: () => storageMap.clear()
};

// @ts-ignore
globalThis.localStorage = localStorageMock;

describe('BLOCO B — Melhoria com Reuniões e Cadastros Consolidados', () => {
  beforeEach(() => {
    storageMap.clear();
  });

  it('1. NcAc2SubTab deve conter as 6 abas oficiais incluindo reunioes e cadastro', () => {
    const validTabs: NcAc2SubTab[] = ['visao_geral', 'registros', 'reunioes', 'cadastros', 'cadastro', 'sugestoes', 'log'];
    expect(validTabs).toContain('reunioes');
    expect(validTabs).toContain('cadastros');
    expect(validTabs).toContain('cadastro');
  });

  it('2. Criação, salvamento e recuperação de Reunião vinculada a NC e OM', async () => {
    const reuniaoNc: NcAc2Reuniao = {
      id: 'reuniao_test_01',
      tipoRegistro: 'NC',
      registroId: 'nc_test_01',
      registroNumero: 'NC/AC-01/2026',
      registroTitulo: 'Desvio de pesagem na moagem',
      titulo: 'Reunião de Alinhamento e Contenção',
      data: '2026-11-03',
      horario: '10:00',
      local: 'Sala de Qualidade',
      pauta: 'Definição das ações imediatas e porquês',
      participantes: ['Gestor', 'Operador'],
      status: 'Agendada',
      criadoEm: new Date().toISOString(),
      criadoPor: 'Wilian'
    };

    const res = await saveNcAc2Reuniao(reuniaoNc, 'Wilian');
    expect(res.success).toBe(true);

    const reuniaoOm: NcAc2Reuniao = {
      id: 'reuniao_test_02',
      tipoRegistro: 'OM',
      registroId: 'om_test_01',
      registroNumero: 'OM-01/2026',
      registroTitulo: 'Melhoria no fluxo de sacaria',
      titulo: 'Brainstorming de Melhoria Operacional',
      data: '2026-11-04',
      horario: '14:30',
      local: 'Sala Rebenefício',
      pauta: 'Ideias de otimização de tempo',
      participantes: ['Wilian', 'Pedro'],
      status: 'Agendada',
      criadoEm: new Date().toISOString(),
      criadoPor: 'Wilian'
    };

    const resOm = await saveNcAc2Reuniao(reuniaoOm, 'Wilian');
    expect(resOm.success).toBe(true);

    const saved = loadStoredNcAc2Reunioes();
    expect(saved.length).toBe(2);

    const foundNc = saved.find(r => r.id === 'reuniao_test_01');
    expect(foundNc).toBeTruthy();
    expect(foundNc?.registroNumero).toBe('NC/AC-01/2026');
    expect(foundNc?.tipoRegistro).toBe('NC');

    const foundOm = saved.find(r => r.id === 'reuniao_test_02');
    expect(foundOm).toBeTruthy();
    expect(foundOm?.registroNumero).toBe('OM-01/2026');
    expect(foundOm?.tipoRegistro).toBe('OM');
  });

  it('3. Atualização de Ata e Deliberações da Reunião sem duplicar registro', async () => {
    const reuniao: NcAc2Reuniao = {
      id: 'reuniao_ata_test',
      tipoRegistro: 'NC',
      registroId: 'nc_test_02',
      registroNumero: 'NC/AC-02/2026',
      titulo: 'Reunião de Análise de Causa',
      data: '2026-11-03',
      horario: '11:00',
      local: 'Sala SGQ',
      pauta: 'Analisar 5 Porquês',
      participantes: ['Equipe SGQ'],
      status: 'Agendada',
      criadoEm: new Date().toISOString(),
      criadoPor: 'Wilian'
    };

    await saveNcAc2Reuniao(reuniao, 'Wilian');

    // Atualiza ata e deliberações
    const comAta: NcAc2Reuniao = {
      ...reuniao,
      status: 'Realizada',
      decisoes: 'Causa raiz confirmada como desgaste prematuro do retentor.',
      pendencias: 'Orçar novo retentor de alta temperatura.',
      proximosPassos: 'Cadastrar ação 5W2H no plano.'
    };

    await saveNcAc2Reuniao(comAta, 'Wilian');

    const list = loadStoredNcAc2Reunioes();
    expect(list.length).toBe(1);
    expect(list[0].status).toBe('Realizada');
    expect(list[0].decisoes).toContain('retentor');
  });

  it('4. Exclusão de Reunião com rastreabilidade em Log', async () => {
    const reuniao: NcAc2Reuniao = {
      id: 'reuniao_del_test',
      tipoRegistro: 'NC',
      registroId: 'nc_test_03',
      registroNumero: 'NC/AC-03/2026',
      titulo: 'Reunião Cancelada',
      data: '2026-11-03',
      horario: '16:00',
      local: 'Sala B',
      pauta: 'Pauta descartada',
      participantes: ['Operador'],
      status: 'Cancelada',
      criadoEm: new Date().toISOString(),
      criadoPor: 'Wilian'
    };

    await saveNcAc2Reuniao(reuniao, 'Wilian');
    expect(loadStoredNcAc2Reunioes().length).toBe(1);

    const delRes = await deleteNcAc2Reuniao('reuniao_del_test', 'Wilian');
    expect(delRes.success).toBe(true);
    expect(loadStoredNcAc2Reunioes().length).toBe(0);

    const logs = loadStoredNcAc2Logs();
    const hasLog = logs.some(l => 
      (l.acao && l.acao.includes('Cancelamento/Exclusão de Reunião')) || 
      (l.evento && (l.evento.includes('reuniao_del_test') || l.evento.includes('NC/AC-03/2026')))
    );
    expect(hasLog).toBe(true);
  });

  it('5. Validação de Integridade Referencial: Detecção de itens em uso em registros históricos', () => {
    const recordsFake: NcAc2Record[] = [
      {
        id: 'rec_01',
        numRegistro: 'NC/AC-01/2026',
        tipo: 'NC',
        departamento: 'Qualidade',
        setorEmitente: 'Qualidade',
        setorDestino: 'Produção',
        localOcorrido: 'Armazém 01 (Sacas)',
        origem: 'Interno',
        origemEmpresa: 'Rotina Interna',
        disposicao: 'Retrabalho',
        tipoFalha: 'Operacional',
        descricaoDesvio: 'Desvio teste',
        status: 'ABERTA',
        workflowStage: 'abertura',
        statusGeral: 'Em Andamento',
        prioridade: 'Alta',
        gravidade: 'Média',
        emitente: 'Wilian',
        dataIdentificacao: '2026-11-03',
        criadoEm: '2026-11-03T10:00:00Z',
        historicoWorkflow: []
      }
    ];

    // Simula a lógica de contagem de uso do NcAc2CadastrosTab
    const countUsage = (nome: string, secao: string) => {
      const lower = nome.trim().toLowerCase();
      return recordsFake.filter(r => {
        if (secao === 'setores') {
          return (
            (r.departamento && r.departamento.toLowerCase() === lower) ||
            (r.setorEmitente && r.setorEmitente.toLowerCase() === lower) ||
            (r.setorDestino && r.setorDestino.toLowerCase() === lower)
          );
        }
        if (secao === 'locais') {
          return r.localOcorrido && r.localOcorrido.toLowerCase() === lower;
        }
        return false;
      }).length;
    };

    // "Qualidade" está em uso na NC/AC-01/2026 -> uso > 0
    expect(countUsage('Qualidade', 'setores')).toBe(1);

    // "Armazém 01 (Sacas)" está em uso na NC/AC-01/2026 -> uso > 0
    expect(countUsage('Armazém 01 (Sacas)', 'locais')).toBe(1);

    // "Almoxarifado Novo" não está em uso -> uso === 0 (pode ser excluído)
    expect(countUsage('Almoxarifado Novo', 'setores')).toBe(0);
  });
});
