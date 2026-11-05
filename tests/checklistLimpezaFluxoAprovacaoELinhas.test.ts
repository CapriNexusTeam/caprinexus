import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  ChecklistLimpezaService,
  isUsuarioAutorizadoAprovacaoEtapa8
} from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaService';
import {
  LINHAS_ARMAZEM_PRESET,
  normalizarLinhaOperacao,
  ETAPAS_LIMPEZA_CONFIG
} from '../src/components/logisticaArmazem/checklistLimpeza/types';
import { notificationEngine } from '../src/services/notificationEngine';

// Mock de notificação para testes em Node
(notificationEngine as any).emitEvent = async () => 'notif-mock-ok';

describe('Checklist Limpeza da Linha — Fluxo de Aprovação, 3 Linhas e Usuários da Sessão', () => {

  // Mock de storage isolado para os testes
  const mockStorage: Record<string, string> = {};

  beforeEach(() => {
    Object.keys(mockStorage).forEach(k => delete mockStorage[k]);
    (globalThis as any).localStorage = {
      getItem: (key: string) => mockStorage[key] || null,
      setItem: (key: string, val: string) => { mockStorage[key] = val; },
      removeItem: (key: string) => { delete mockStorage[key]; }
    };
    delete (globalThis as any).window;
    ChecklistLimpezaService.salvarChecklists([]);
  });

  it('1. Deve conter estritamente as três linhas de operação homologadas: Recebimento, Rebenefício e Expedição', () => {
    assert.strictEqual(LINHAS_ARMAZEM_PRESET.length, 3);
    assert.ok(LINHAS_ARMAZEM_PRESET.includes('Recebimento'), 'Deve incluir linha Recebimento');
    assert.ok(LINHAS_ARMAZEM_PRESET.includes('Rebenefício'), 'Deve incluir linha Rebenefício');
    assert.ok(LINHAS_ARMAZEM_PRESET.includes('Expedição'), 'Deve incluir linha Expedição');

    // Não deve conter linhas legadas soltas
    assert.ok(!LINHAS_ARMAZEM_PRESET.includes('Linha 01 — Rebenefício Geral' as any));
    assert.ok(!LINHAS_ARMAZEM_PRESET.includes('Linha 04 — Moega de Recebimento' as any));

    // Normalização retrocompatível
    assert.strictEqual(normalizarLinhaOperacao('Linha 04 — Moega de Recebimento'), 'Recebimento');
    assert.strictEqual(normalizarLinhaOperacao('Linha 01 — Rebenefício Geral'), 'Rebenefício');
    assert.strictEqual(normalizarLinhaOperacao('Expedição de Café'), 'Expedição');
  });

  it('2. Deve registrar automaticamente o usuário autenticado da sessão sem nomes fictícios (Marcos/Encarregado)', () => {
    const usuarioLogado = {
      id: 'usr-lucas-777',
      username: 'lucas.oliveira',
      name: 'Lucas Oliveira',
      displayName: 'Lucas Oliveira',
      email: 'lucas@caprinexus.local',
      role: 'operador'
    };

    const checklist = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-REC-2026-01',
      responsavel: usuarioLogado.name,
      responsavelId: usuarioLogado.id,
      responsavelUsername: usuarioLogado.username,
      dataExecucao: '2026-11-05',
      horarioInicio: '08:30'
    });

    assert.ok(checklist.id.startsWith('CHK-LIMP-'));
    assert.strictEqual(checklist.linha, 'Recebimento');
    assert.strictEqual(checklist.lote, 'LOTE-REC-2026-01');
    assert.strictEqual(checklist.responsavelLimpeza, 'Lucas Oliveira');
    assert.strictEqual(checklist.responsavelId, 'usr-lucas-777');
    assert.strictEqual(checklist.responsavelUsername, 'lucas.oliveira');
    assert.strictEqual(checklist.criadoPor, 'Lucas Oliveira');
    assert.strictEqual(checklist.criadoPorId, 'usr-lucas-777');

    // Garantir que não existe fallback para "Marcos" ou "Encarregado"
    assert.notStrictEqual(checklist.responsavelLimpeza, 'Marcos');
    assert.notStrictEqual(checklist.responsavelLimpeza, 'Encarregado');
    assert.notStrictEqual(checklist.criadoPor, 'Marcos');
    assert.notStrictEqual(checklist.criadoPor, 'Encarregado');
  });

  it('3. Deve cumprir o fluxo completo nas 3 linhas: preenchimento de etapas por múltiplos usuários e aprovação final', () => {
    const usuarioOperadorA = {
      id: 'usr-op-a',
      username: 'joao.silva',
      name: 'João Silva',
      role: 'operador'
    };

    const usuarioOperadorB = {
      id: 'usr-op-b',
      username: 'ana.pereira',
      name: 'Ana Pereira',
      role: 'operador'
    };

    const usuarioAprovador = {
      id: 'usr-aprov-1',
      username: 'carlos.lider',
      name: 'Carlos Líder',
      role: 'admin',
      isMaster: true
    };

    // Linha 1: Recebimento
    const chkRecebimento = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-RECEB-900',
      responsavel: usuarioOperadorA.name,
      responsavelId: usuarioOperadorA.id,
      responsavelUsername: usuarioOperadorA.username
    });

    // Operador A conclui etapa 1
    ChecklistLimpezaService.atualizarEtapa(chkRecebimento.id, 1, {
      concluida: true,
      responsavel: usuarioOperadorA.name,
      usuarioAtivo: usuarioOperadorA
    });

    // Operador B conclui etapa 2
    ChecklistLimpezaService.atualizarEtapa(chkRecebimento.id, 2, {
      concluida: true,
      responsavel: usuarioOperadorB.name,
      usuarioAtivo: usuarioOperadorB
    });

    // Operador B anexa fotos e conclui etapas 3 a 7
    for (let e = 3; e <= 7; e++) {
      ChecklistLimpezaService.atualizarEtapa(chkRecebimento.id, e, {
        concluida: true,
        responsavel: usuarioOperadorB.name,
        usuarioAtivo: usuarioOperadorB,
        foto: {
          id: `foto-${e}`,
          url: `data:image/jpeg;base64,mockfotoetapa${e}`,
          nomeArquivo: `evidencia_etapa_${e}.jpg`,
          enviadoEm: new Date().toISOString()
        }
      });
    }

    const posEtapas = ChecklistLimpezaService.getChecklistById(chkRecebimento.id)!;
    assert.strictEqual(posEtapas.etapas[1].responsavel, 'João Silva');
    assert.strictEqual(posEtapas.etapas[2].responsavel, 'Ana Pereira');
    assert.strictEqual(posEtapas.etapas[7].responsavel, 'Ana Pereira');

    // Validação de submissão
    const podeAprovar = ChecklistLimpezaService.podeSubmeterAprovacao(posEtapas);
    assert.strictEqual(podeAprovar.pode, true);

    // Aprovador C clica em "Aprovar e Liberar Linha" (Etapa 8)
    const aprovacaoRes = ChecklistLimpezaService.avaliarPorFilipe(chkRecebimento.id, {
      decisao: 'APROVADO',
      usuarioAprovador: usuarioAprovador,
      parecer: 'Limpeza aprovada com excelência. Moega desobstruída e linha liberada.'
    });

    assert.strictEqual(aprovacaoRes.success, true);
    assert.strictEqual(aprovacaoRes.checklist?.status, 'APROVADO');
    assert.strictEqual(aprovacaoRes.checklist?.aprovacaoFinal?.nomeAprovador, 'Carlos Líder');
    assert.strictEqual(aprovacaoRes.checklist?.aprovacaoFinal?.aprovadorId, 'usr-aprov-1');
    assert.strictEqual(aprovacaoRes.checklist?.etapas[8].responsavel, 'Carlos Líder');
    assert.strictEqual(aprovacaoRes.checklist?.etapas[8].concluida, true);
  });

  it('4. Ao aprovar, o checklist deve ser arquivado em Salvos/Finalizados e a linha deve ser liberada para novo ciclo', () => {
    const usuario = { id: 'usr-1', username: 'pedro', name: 'Pedro Santos', role: 'admin' };

    // Criar e aprovar checklist na linha Rebenefício
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Rebenefício',
      lote: 'LOTE-REBEN-01',
      responsavel: usuario.name
    });

    // Concluir 1 a 7
    for (let e = 1; e <= 7; e++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, e, {
        concluida: true,
        responsavel: usuario.name,
        foto: e >= 3 ? {
          id: `foto-${e}`,
          url: 'data:image/jpeg;base64,abc',
          nomeArquivo: 'foto.jpg',
          enviadoEm: new Date().toISOString()
        } : undefined
      });
    }

    // Aprovar e Liberar Linha
    ChecklistLimpezaService.avaliarPorFilipe(chk.id, {
      decisao: 'APROVADO',
      usuarioAprovador: usuario,
      parecer: 'Linha de rebenefício 100% liberada.'
    });

    // 1. Confirmar que está nos Finalizados
    const finalizados = ChecklistLimpezaService.getChecklistsFinalizados();
    assert.ok(finalizados.some(f => f.id === chk.id && f.status === 'APROVADO'));

    // 2. Confirmar que a linha Rebenefício está LIBERADA
    const statusLinhas = ChecklistLimpezaService.getStatusLinhasOperacao();
    assert.strictEqual(statusLinhas['Rebenefício'].status, 'LIBERADA');
    assert.strictEqual(statusLinhas['Rebenefício'].ultimoFinalizado?.id, chk.id);
    assert.strictEqual(statusLinhas['Rebenefício'].checklistAtivo, undefined);

    // 3. Confirmar que é possível iniciar um novo checklist na mesma linha liberada
    const novoCiclo = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Rebenefício',
      lote: 'LOTE-REBEN-02',
      responsavel: usuario.name
    });

    assert.ok(novoCiclo.id !== chk.id);
    assert.strictEqual(novoCiclo.lote, 'LOTE-REBEN-02');
    assert.strictEqual(novoCiclo.status, 'EM_ANDAMENTO');

    // A linha passa a ficar EM_LIMPEZA com o novo lote
    const statusLinhasNovo = ChecklistLimpezaService.getStatusLinhasOperacao();
    assert.strictEqual(statusLinhasNovo['Rebenefício'].status, 'EM_LIMPEZA');
    assert.strictEqual(statusLinhasNovo['Rebenefício'].checklistAtivo?.id, novoCiclo.id);
    assert.strictEqual(statusLinhasNovo['Rebenefício'].checklistAtivo?.lote, 'LOTE-REBEN-02');

    // O checklist anterior continua preservado nos finalizados
    const finalizadosAposNovo = ChecklistLimpezaService.getChecklistsFinalizados();
    assert.ok(finalizadosAposNovo.some(f => f.id === chk.id && f.lote === 'LOTE-REBEN-01'));
  });

  it('5. Três linhas operando em paralelo sem misturar informações entre si', () => {
    const usuario = { id: 'usr-1', username: 'marcio', name: 'Márcio Souza', role: 'admin' };

    const chkRecebimento = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-REC-001',
      responsavel: usuario.name
    });

    const chkRebeneficio = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Rebenefício',
      lote: 'LOTE-REB-002',
      responsavel: usuario.name
    });

    const chkExpedicao = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Expedição',
      lote: 'LOTE-EXP-003',
      responsavel: usuario.name
    });

    const statusLinhas = ChecklistLimpezaService.getStatusLinhasOperacao();
    assert.strictEqual(statusLinhas['Recebimento'].checklistAtivo?.id, chkRecebimento.id);
    assert.strictEqual(statusLinhas['Recebimento'].checklistAtivo?.lote, 'LOTE-REC-001');

    assert.strictEqual(statusLinhas['Rebenefício'].checklistAtivo?.id, chkRebeneficio.id);
    assert.strictEqual(statusLinhas['Rebenefício'].checklistAtivo?.lote, 'LOTE-REB-002');

    assert.strictEqual(statusLinhas['Expedição'].checklistAtivo?.id, chkExpedicao.id);
    assert.strictEqual(statusLinhas['Expedição'].checklistAtivo?.lote, 'LOTE-EXP-003');

    // Concluir Etapa 1 somente em Expedição
    ChecklistLimpezaService.atualizarEtapa(chkExpedicao.id, 1, {
      concluida: true,
      responsavel: usuario.name
    });

    // Recebimento e Rebenefício continuam na Etapa 1 pendente, sem interferência
    const chkRecCheck = ChecklistLimpezaService.getChecklistById(chkRecebimento.id)!;
    const chkExpCheck = ChecklistLimpezaService.getChecklistById(chkExpedicao.id)!;

    assert.strictEqual(chkRecCheck.etapas[1].concluida, false);
    assert.strictEqual(chkExpCheck.etapas[1].concluida, true);
  });

  it('6. Persistência após reload: os registros aprovados permanecem salvos no storage central', () => {
    const usuario = { id: 'usr-reload', username: 'carla', name: 'Carla Dias', role: 'admin' };

    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Expedição',
      lote: 'LOTE-PERSIST-99',
      responsavel: usuario.name
    });

    for (let e = 1; e <= 7; e++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, e, {
        concluida: true,
        responsavel: usuario.name,
        foto: e >= 3 ? {
          id: `foto-${e}`,
          url: 'data:image/jpeg;base64,foto',
          nomeArquivo: 'foto.jpg',
          enviadoEm: new Date().toISOString()
        } : undefined
      });
    }

    ChecklistLimpezaService.avaliarPorFilipe(chk.id, {
      decisao: 'APROVADO',
      usuarioAprovador: usuario,
      parecer: 'Aprovado para embarque.'
    });

    // Simula reload da página zerando a memória do serviço e lendo diretamente do localStorage
    (ChecklistLimpezaService as any).cachedChecklists = null;
    const lidosPosReload = ChecklistLimpezaService.getChecklists();
    const recuperado = lidosPosReload.find(c => c.id === chk.id);

    assert.ok(recuperado, 'Checklist deve existir no storage após reload');
    assert.strictEqual(recuperado?.status, 'APROVADO');
    assert.strictEqual(recuperado?.lote, 'LOTE-PERSIST-99');
    assert.strictEqual(recuperado?.aprovacaoFinal?.nomeAprovador, 'Carla Dias');
    assert.strictEqual(recuperado?.etapas[8].responsavel, 'Carla Dias');

    const finalizadosPosReload = ChecklistLimpezaService.getChecklistsFinalizados();
    assert.ok(finalizadosPosReload.some(f => f.id === chk.id));
  });

});
