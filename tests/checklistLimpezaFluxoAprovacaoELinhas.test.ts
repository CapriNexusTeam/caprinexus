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

    // Operador B conclui etapa 2 (com foto obrigatória)
    ChecklistLimpezaService.atualizarEtapa(chkRecebimento.id, 2, {
      concluida: true,
      responsavel: usuarioOperadorB.name,
      usuarioAtivo: usuarioOperadorB,
      foto: {
        id: 'foto-2',
        url: 'data:image/jpeg;base64,mockfotoetapa2',
        nomeArquivo: 'evidencia_etapa_2.jpg',
        enviadoEm: new Date().toISOString()
      }
    });

    // Operador B conclui etapas 3 a 7 (fotos de 3 a 6)
    for (let e = 3; e <= 7; e++) {
      ChecklistLimpezaService.atualizarEtapa(chkRecebimento.id, e, {
        concluida: true,
        responsavel: usuarioOperadorB.name,
        usuarioAtivo: usuarioOperadorB,
        foto: e <= 6 ? {
          id: `foto-${e}`,
          url: `data:image/jpeg;base64,mockfotoetapa${e}`,
          nomeArquivo: `evidencia_etapa_${e}.jpg`,
          enviadoEm: new Date().toISOString()
        } : undefined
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

    // Concluir 1 a 7 (etapas 2 a 6 com foto)
    for (let e = 1; e <= 7; e++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, e, {
        concluida: true,
        responsavel: usuario.name,
        foto: e >= 2 && e <= 6 ? {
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
        foto: e >= 2 && e <= 6 ? {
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

  it('7. Somente quando a Etapa 8 for aprovada o checklist é finalizado e a linha é liberada', () => {
    const operadorComum = {
      id: 'usr-operador-comum',
      username: 'marcelo.silva',
      name: 'Marcelo Silva',
      role: 'operador' // Sem permissão de aprovador técnico
    };

    // Iniciar novo checklist na linha Recebimento
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-FINAL-8',
      responsavel: operadorComum.name,
      responsavelId: operadorComum.id,
      responsavelUsername: operadorComum.username
    });

    // Concluir apenas as etapas operacionais de 1 a 7 (fotos de 2 a 6)
    for (let e = 1; e <= 7; e++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, e, {
        concluida: true,
        responsavel: operadorComum.name,
        usuarioAtivo: operadorComum,
        foto: e >= 2 && e <= 6 ? {
          id: `foto-op-${e}`,
          url: 'data:image/jpeg;base64,mock',
          nomeArquivo: 'foto.jpg',
          enviadoEm: new Date().toISOString()
        } : undefined
      });
    }

    const pos7 = ChecklistLimpezaService.getChecklistById(chk.id)!;
    // Enquanto a Etapa 8 não for aprovada, NÃO deve estar finalizado nem ter a linha liberada
    assert.strictEqual(pos7.etapas[8]?.concluida, false);
    assert.strictEqual(pos7.status, 'AGUARDANDO_APROVACAO');
    assert.strictEqual(ChecklistLimpezaService.getStatusLinhasOperacao()['Recebimento'].status, 'AGUARDANDO_APROVACAO');

    // A submissão das etapas 1 a 7 deve estar pronta para a aprovação final na Etapa 8
    const checagem = ChecklistLimpezaService.podeSubmeterAprovacao(pos7);
    assert.strictEqual(checagem.pode, true);
    assert.strictEqual(checagem.pendencias.length, 0);

    // Ao aprovar e finalizar na Etapa 8, o checklist conclui e libera a linha
    const resAprov = ChecklistLimpezaService.avaliarPorFilipe(chk.id, {
      decisao: 'APROVADO',
      usuarioAprovador: operadorComum
    });

    assert.strictEqual(resAprov.success, true);
    assert.strictEqual(resAprov.checklist?.status, 'APROVADO');
    assert.strictEqual(resAprov.checklist?.etapas[8].concluida, true);
    assert.strictEqual(resAprov.checklist?.aprovacaoFinal?.nomeAprovador, 'Marcelo Silva');
    assert.ok(resAprov.checklist?.aprovacaoFinal?.parecer && resAprov.checklist.aprovacaoFinal.parecer.length > 0);

    // Linha Recebimento deve estar liberada para nova operação
    const statusLinhas = ChecklistLimpezaService.getStatusLinhasOperacao();
    assert.strictEqual(statusLinhas['Recebimento'].status, 'LIBERADA');
    assert.strictEqual(statusLinhas['Recebimento'].checklistAtivo, undefined);
  });

  it('8. Progresso das etapas deve atingir 100% e pendências ficam vazias após conclusão completa incluindo Etapa 8', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Expedição',
      lote: 'LOTE-PROG-100',
      responsavel: 'Lucas Teste'
    });

    for (let e = 1; e <= 7; e++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, e, {
        concluida: true,
        responsavel: 'Lucas Teste',
        foto: e >= 2 && e <= 6 ? {
          id: `foto-${e}`,
          url: 'data:image/jpeg;base64,mock',
          nomeArquivo: 'foto.jpg',
          enviadoEm: new Date().toISOString()
        } : undefined
      });
    }

    const pos7 = ChecklistLimpezaService.getChecklistById(chk.id)!;
    const prog7 = ChecklistLimpezaService.calcularProgresso(pos7);
    assert.strictEqual(prog7.concluidas, 7);
    assert.strictEqual(prog7.porcentagem, 88);

    // Finaliza a Etapa 8
    ChecklistLimpezaService.finalizarChecklistEtapa8(chk.id, {
      usuario: { id: 'adm-1', username: 'admin', name: 'Lucas Teste', role: 'admin' }
    });

    const pos8 = ChecklistLimpezaService.getChecklistById(chk.id)!;
    const prog = ChecklistLimpezaService.calcularProgresso(pos8);

    assert.strictEqual(prog.porcentagem, 100);
    assert.strictEqual(prog.pendencias.length, 0);
  });

  it('9. Solicitação de correção na Etapa 8 continua restrita a aprovador técnico e exige justificativa', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Rebenefício',
      lote: 'LOTE-REPROV-TEST',
      responsavel: 'Operador Teste'
    });

    // Tentativa de solicitar correção por operador comum (sem permissão)
    const resOperador = ChecklistLimpezaService.avaliarPorFilipe(chk.id, {
      decisao: 'SOLICITADA_CORRECAO',
      usuarioAprovador: { id: 'op-1', username: 'op', name: 'Operador', role: 'operador' },
      parecer: 'Ressalva na moega'
    });
    assert.strictEqual(resOperador.success, false);
    assert.ok(resOperador.error?.includes('Acesso negado'));

    // Tentativa de solicitar correção por aprovador técnico sem justificativa
    const resSemParecer = ChecklistLimpezaService.avaliarPorFilipe(chk.id, {
      decisao: 'SOLICITADA_CORRECAO',
      usuarioAprovador: { id: 'adm-1', username: 'adm', name: 'Admin', role: 'admin', isMaster: true },
      parecer: '   '
    });
    assert.strictEqual(resSemParecer.success, false);
    assert.ok(resSemParecer.error?.includes('justificativa detalhada'));
  });

  it('10. Exclusão segura de limpezas em andamento nas 3 linhas operacionais (Recebimento, Rebenefício, Expedição)', () => {
    const usuarioAutorizado = {
      id: 'usr-gestor-1',
      username: 'gestor.armazem',
      name: 'Gestor Armazém',
      role: 'operador',
      permissions: {
        'logistica_armazem:subtab:limpeza_linha': ['view', 'edit']
      }
    };

    // Cria checklists em andamento nas 3 linhas
    const chkRec = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-REC-EXCLUIR',
      responsavel: 'Op Recebimento'
    });
    const chkReb = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Rebenefício',
      lote: 'LOTE-REB-MANTER',
      responsavel: 'Op Rebenefício'
    });
    const chkExp = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Expedição',
      lote: 'LOTE-EXP-EXCLUIR',
      responsavel: 'Op Expedição'
    });

    // Estado antes da exclusão
    let statusLinhas = ChecklistLimpezaService.getStatusLinhasOperacao();
    assert.strictEqual(statusLinhas['Recebimento'].status, 'EM_LIMPEZA');
    assert.strictEqual(statusLinhas['Rebenefício'].status, 'EM_LIMPEZA');
    assert.strictEqual(statusLinhas['Expedição'].status, 'EM_LIMPEZA');

    // 1. Exclui o checklist da linha Recebimento
    const resRec = ChecklistLimpezaService.excluirChecklist(chkRec.id, { usuario: usuarioAutorizado });
    assert.strictEqual(resRec.success, true);
    assert.strictEqual(ChecklistLimpezaService.getChecklistById(chkRec.id), undefined);

    // Linha Recebimento deve ter sido liberada imediatamente
    statusLinhas = ChecklistLimpezaService.getStatusLinhasOperacao();
    assert.strictEqual(statusLinhas['Recebimento'].status, 'LIBERADA');
    assert.strictEqual(statusLinhas['Recebimento'].checklistAtivo, undefined);

    // As outras duas linhas NÃO devem ter sido afetadas
    assert.strictEqual(statusLinhas['Rebenefício'].status, 'EM_LIMPEZA');
    assert.strictEqual(statusLinhas['Rebenefício'].checklistAtivo?.id, chkReb.id);
    assert.strictEqual(statusLinhas['Expedição'].status, 'EM_LIMPEZA');
    assert.strictEqual(statusLinhas['Expedição'].checklistAtivo?.id, chkExp.id);

    // 2. Exclui o checklist da linha Expedição
    const resExp = ChecklistLimpezaService.excluirChecklist(chkExp.id, { usuario: usuarioAutorizado });
    assert.strictEqual(resExp.success, true);
    assert.strictEqual(ChecklistLimpezaService.getChecklistById(chkExp.id), undefined);

    statusLinhas = ChecklistLimpezaService.getStatusLinhasOperacao();
    assert.strictEqual(statusLinhas['Expedição'].status, 'LIBERADA');
    assert.strictEqual(statusLinhas['Rebenefício'].status, 'EM_LIMPEZA'); // Continua intocada

    // 3. Exclui o checklist da linha Rebenefício
    const resReb = ChecklistLimpezaService.excluirChecklist(chkReb.id, { usuario: usuarioAutorizado });
    assert.strictEqual(resReb.success, true);
    assert.strictEqual(ChecklistLimpezaService.getChecklistById(chkReb.id), undefined);

    statusLinhas = ChecklistLimpezaService.getStatusLinhasOperacao();
    assert.strictEqual(statusLinhas['Rebenefício'].status, 'LIBERADA');
  });

  it('11. Bloqueio estrito de exclusão para processos já finalizados ou aprovados', () => {
    const usuarioAutorizado = {
      id: 'usr-gestor-1',
      username: 'gestor.armazem',
      name: 'Gestor Armazém',
      role: 'admin',
      isMaster: true
    };

    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-REC-APROVADO',
      responsavel: 'Op Recebimento'
    });

    // Conclui e aprova o checklist
    for (let e = 1; e <= 7; e++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, e, {
        concluida: true,
        responsavel: 'Op Recebimento',
        foto: e >= 2 && e <= 6 ? { id: `f-${e}`, url: `data:image/jpeg;base64,mockimgok${e}`, nomeArquivo: 'f.jpg', enviadoEm: new Date().toISOString() } : undefined
      });
    }

    const resAprov = ChecklistLimpezaService.avaliarPorFilipe(chk.id, {
      decisao: 'APROVADO',
      usuarioAprovador: usuarioAutorizado
    });
    assert.strictEqual(resAprov.success, true);

    const chkAprovado = ChecklistLimpezaService.getChecklistById(chk.id)!;
    assert.strictEqual(chkAprovado.status, 'APROVADO');

    // Tentativa de excluir processo finalizado / aprovado DEVE falhar
    const resExclusao = ChecklistLimpezaService.excluirChecklist(chk.id, { usuario: usuarioAutorizado });
    assert.strictEqual(resExclusao.success, false);
    assert.ok(resExclusao.error?.includes('Não é permitido excluir processos de limpeza já finalizados ou aprovados'));

    // O registro DEVE continuar preservado no banco / storage
    const chkPreservado = ChecklistLimpezaService.getChecklistById(chk.id);
    assert.ok(chkPreservado, 'O checklist aprovado deve permanecer intacto');
    assert.strictEqual(chkPreservado?.status, 'APROVADO');
  });

  it('12. Bloqueio de exclusão quando o usuário não possui permissão de acesso ao módulo', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Rebenefício',
      lote: 'LOTE-SEM-PERM',
      responsavel: 'Op Teste'
    });

    const usuarioSemPerm = {
      id: 'usr-visitante',
      username: 'visitante',
      name: 'Visitante',
      role: 'visitante'
    };

    const resExclusao = ChecklistLimpezaService.excluirChecklist(chk.id, { usuario: usuarioSemPerm });
    assert.strictEqual(resExclusao.success, false);
    assert.ok(resExclusao.error?.includes('Acesso negado'));

    // O checklist deve permanecer intocado
    assert.ok(ChecklistLimpezaService.getChecklistById(chk.id));
  });

});
