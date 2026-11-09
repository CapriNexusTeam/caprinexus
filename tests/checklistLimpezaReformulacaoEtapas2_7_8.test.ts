import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  ChecklistLimpezaService
} from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaService';
import { notificationEngine } from '../src/services/notificationEngine';
import { FotoAnexo } from '../src/components/logisticaArmazem/checklistLimpeza/types';

// Stub do NotificationEngine
(notificationEngine as any).emitEvent = async (params: any) => {
  return 'notif-mock-' + (params.deduplicationKey || 'default');
};

// Mock para localStorage em ambiente de teste Node.js
class LocalStorageMock {
  private store: Record<string, string> = {};
  getItem(key: string): string | null {
    return this.store[key] || null;
  }
  setItem(key: string, value: string): void {
    this.store[key] = String(value);
  }
  removeItem(key: string): void {
    delete this.store[key];
  }
  clear(): void {
    this.store = {};
  }
}

if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = new LocalStorageMock();
}

const mockFoto = (nome: string): FotoAnexo => ({
  id: `foto-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
  url: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP...',
  nomeArquivo: `${nome}.jpg`,
  enviadoEm: new Date().toISOString(),
  tamanhoBytes: 15420
});

describe('Checklist Limpeza da Linha — Reformulação Etapas 2, 7 e 8 (13 Cenários Obrigatórios)', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  // CENÁRIO 1: Etapa 2 com SIM e todas as condições cumpridas
  it('Cenário 1: Etapa 2 com SIM e todas as condições cumpridas deve validar e avançar para Etapa 3', () => {
    // 1. Cria checklist do dia anterior completo e finalizado
    const chkAnterior = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-ANT-001',
      responsavel: 'Operador Anterior',
      dataExecucao: '2026-11-05',
      horarioInicio: '08:00'
    });

    // Conclui todas as etapas no anterior
    for (let i = 1; i <= 7; i++) {
      ChecklistLimpezaService.atualizarEtapa(chkAnterior.id, i, {
        concluida: true,
        responsavel: 'Operador Anterior',
        foto: i >= 3 ? mockFoto(`etapa-${i}`) : undefined
      });
    }

    ChecklistLimpezaService.finalizarChecklistEtapa8(chkAnterior.id, {
      tipoLimpeza: 'SUPERFICIAL',
      usuario: { id: 'u-ant', username: 'op.anterior', name: 'Operador Anterior' }
    });

    // 2. Novo checklist hoje
    const chkHoje = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-HOJE-001',
      responsavel: 'Operador Hoje',
      dataExecucao: '2026-11-06',
      horarioInicio: '07:30'
    });

    // Conclui Etapa 1
    ChecklistLimpezaService.atualizarEtapa(chkHoje.id, 1, { concluida: true, responsavel: 'Operador Hoje' });

    // Responde SIM na Etapa 2 (validação automática por continuidade)
    const res = ChecklistLimpezaService.responderEtapa2DiaAnterior(chkHoje.id, {
      resposta: 'SIM',
      usuario: { id: 'u-hoje', username: 'op.hoje', name: 'Operador Hoje' }
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.checklist?.etapas[2].concluida, true);
    assert.strictEqual(res.checklist?.etapas[2].respostaDiaAnterior, 'SIM');
    assert.strictEqual(res.checklist?.etapas[2].validadaAutomaticamente, true);
    assert.strictEqual(res.checklist?.etapas[2].checklistOrigemId, chkAnterior.id);
    assert.strictEqual(res.checklist?.etapas[2].loteOrigem, chkAnterior.lote);

    // Validação automática de 3 a 6 por continuidade
    for (let s = 3; s <= 6; s++) {
      assert.strictEqual(res.checklist?.etapas[s].concluida, true);
      assert.strictEqual(res.checklist?.etapas[s].validadaAutomaticamente, true);
      assert.strictEqual(res.checklist?.etapas[s].checklistOrigemId, chkAnterior.id);
    }

    // Etapa 7 liberada para conferência manual, NÃO pré-aprovada
    assert.strictEqual(res.checklist?.etapaAtualLiberada, 7);
    assert.strictEqual(res.checklist?.etapas[7].concluida, false);
    assert.strictEqual(res.checklist?.etapas[7].statusEtapa, 'EM_ANDAMENTO');
    assert.strictEqual(res.checklist?.linhaAptaParaRecebimento, false);
  });

  // CENÁRIO 2: Etapa 2 com SIM quando não há checklist anterior válido
  it('Cenário 2: Etapa 2 com SIM sem checklist anterior concluído deve ser bloqueada com AÇÃO NÃO AUTORIZADA', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Linha Inédita Sem Histórico',
      lote: 'LOTE-NOVO-001',
      responsavel: 'Operador',
      dataExecucao: '2026-11-06',
      horarioInicio: '08:00'
    });

    const res = ChecklistLimpezaService.responderEtapa2DiaAnterior(chk.id, {
      resposta: 'SIM',
      usuario: { id: 'u1', username: 'op', name: 'Operador' }
    });

    assert.strictEqual(res.success, false);
    assert.ok(res.error?.includes('AÇÃO NÃO AUTORIZADA'));
  });

  // CENÁRIO 3: Etapa 2 com SIM e última limpeza anterior incompleta
  it('Cenário 3: Etapa 2 com SIM e última limpeza anterior incompleta deve bloquear com popup de ação não autorizada', () => {
    // Cria checklist anterior incompleto (sem fotos)
    const chkAnteriorIncompleto = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Expedição',
      lote: 'LOTE-EXP-INCOMPLETO',
      responsavel: 'Operador Falho',
      dataExecucao: '2026-11-05',
      horarioInicio: '09:00'
    });
    // Não conclui a etapa 8 nem as fotos
    chkAnteriorIncompleto.status = 'EM_ANDAMENTO';
    ChecklistLimpezaService.salvarChecklistNoFirestore(chkAnteriorIncompleto);

    // Novo checklist
    const chkHoje = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Expedição',
      lote: 'LOTE-EXP-HOJE',
      responsavel: 'Operador Hoje',
      dataExecucao: '2026-11-06',
      horarioInicio: '08:00'
    });

    const validacao = ChecklistLimpezaService.validarCondicoesLimpezaDiaAnterior('Expedição', chkHoje.id);
    assert.strictEqual(validacao.pode, false);
    assert.ok(validacao.motivo?.includes('AÇÃO NÃO AUTORIZADA'));

    // Tentativa de responder SIM é bloqueada
    const res = ChecklistLimpezaService.responderEtapa2DiaAnterior(chkHoje.id, {
      resposta: 'SIM',
      foto: mockFoto('foto-hoje'),
      usuario: { id: 'u-hoje', username: 'op.hoje', name: 'Operador Hoje' }
    });

    assert.strictEqual(res.success, false);
    assert.ok(res.error?.includes('AÇÃO NÃO AUTORIZADA'));
  });

  // CENÁRIO 4: Etapa 2 com NÃO
  it('Cenário 4: Etapa 2 com NÃO deve registrar a resposta NÃO, não considerar concluída e manter restrições', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-NAO-004',
      responsavel: 'Operador',
      dataExecucao: '2026-11-06',
      horarioInicio: '08:00'
    });

    const res = ChecklistLimpezaService.responderEtapa2DiaAnterior(chk.id, {
      resposta: 'NAO',
      usuario: { id: 'u1', username: 'op', name: 'Operador' }
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.checklist?.etapas[2].concluida, false);
    assert.strictEqual(res.checklist?.etapas[2].respostaDiaAnterior, 'NAO');
    assert.strictEqual(res.checklist?.etapaAtualLiberada, 3); // Permite continuar o checklist liberando a Etapa 3
  });

  // CENÁRIO 5: Aprovação da etapa 7 com etapas pendentes: alerta e permissão para continuar
  it('Cenário 5: Aprovação da etapa 7 com etapas pendentes deve listar pendências e permitir aprovação caso o responsável escolha continuar', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-PEND-005',
      responsavel: 'Operador',
      dataExecucao: '2026-11-06',
      horarioInicio: '08:00'
    });

    // Preenche apenas etapas 1 e 2
    ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 2, { concluida: true });

    // Tenta aprovar etapa 7 sem ignorar pendências: retorna pendências
    const res = ChecklistLimpezaService.aprovarLiberacaoLinhaEtapa7(chk.id, {
      usuario: { id: 'u1', username: 'filipe.gerente', name: 'Filipe Encarregado' },
      nomeAprovador: 'Filipe Encarregado'
    });

    assert.strictEqual(res.success, false);
    assert.ok(res.pendencias && res.pendencias.length > 0);

    // Responsável escolhe "Continuar com a aprovação" mesmo com pendências
    const resComPendencias = ChecklistLimpezaService.aprovarLiberacaoLinhaEtapa7(chk.id, {
      usuario: { id: 'u1', username: 'filipe.gerente', name: 'Filipe Encarregado' },
      nomeAprovador: 'Filipe Encarregado',
      ignorarPendencias: true
    });

    assert.strictEqual(resComPendencias.success, true);
    assert.strictEqual(resComPendencias.checklist?.linhaAptaParaRecebimento, true);
    assert.strictEqual(resComPendencias.checklist?.status, 'LINHA_APTA_RECEBIMENTO');
    assert.strictEqual(resComPendencias.checklist?.liberacaoRecebimento?.aprovada, true);
  });

  // CENÁRIO 6: Aprovação da etapa 7 com todas as etapas preenchidas
  it('Cenário 6: Aprovação da etapa 7 com todas as etapas 1 a 7 preenchidas deve aprovar e liberar a linha', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Rebenefício',
      lote: 'LOTE-OK-006',
      responsavel: 'Operador',
      dataExecucao: '2026-11-06',
      horarioInicio: '08:00'
    });

    // Conclui etapas 1 e 2
    ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true, responsavel: 'Operador' });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 2, { concluida: true, responsavel: 'Operador' });

    // Conclui etapas 3 a 7 com fotos
    for (let i = 3; i <= 7; i++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        responsavel: 'Operador',
        foto: mockFoto(`etapa-${i}`)
      });
    }

    const res = ChecklistLimpezaService.aprovarLiberacaoLinhaEtapa7(chk.id, {
      usuario: { id: 'u1', username: 'filipe.gerente', name: 'Filipe' },
      nomeAprovador: 'Filipe',
      parecer: 'Linha inspecionada e liberada para recebimento.'
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.checklist?.linhaAptaParaRecebimento, true);
    assert.strictEqual(res.checklist?.liberacaoRecebimento?.aprovada, true);
    assert.strictEqual(res.checklist?.liberacaoRecebimento?.aprovadoPor, 'Filipe');
    assert.ok(res.checklist?.liberacaoRecebimento?.dataHora);

    // Linha deve aparecer liberada no status operacional
    const statusLinhas = ChecklistLimpezaService.getStatusLinhasOperacao();
    assert.strictEqual(statusLinhas['Rebenefício'].status, 'LIBERADA');
  });

  // CENÁRIO 7: Finalização do recebimento sem preencher a etapa 8
  it('Cenário 7: Linha liberada na etapa 7 permite operação de recebimento sem preencher a etapa 8', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Expedição',
      lote: 'LOTE-RECEB-007',
      responsavel: 'Operador',
      dataExecucao: '2026-11-06',
      horarioInicio: '08:00'
    });

    for (let i = 1; i <= 7; i++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        responsavel: 'Operador',
        foto: i >= 3 ? mockFoto(`etapa-${i}`) : undefined
      });
    }

    ChecklistLimpezaService.aprovarLiberacaoLinhaEtapa7(chk.id, {
      usuario: { id: 'u1', username: 'gerente', name: 'Gerente' }
    });

    const chkAtual = ChecklistLimpezaService.getChecklists().find(c => c.id === chk.id);
    assert.strictEqual(chkAtual?.linhaAptaParaRecebimento, true);
    assert.strictEqual(chkAtual?.etapas[8].concluida, false); // Etapa 8 ainda não concluída
    assert.strictEqual(chkAtual?.status, 'LINHA_APTA_RECEBIMENTO'); // Status oficial da linha apta
  });

  // CENÁRIO 8: Retorno ao checklist após finalizar o recebimento
  it('Cenário 8: Retorno ao checklist após recebimento permite acessar e executar a Etapa 8', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-RETORNO-008',
      responsavel: 'Operador',
      dataExecucao: '2026-11-06',
      horarioInicio: '08:00'
    });

    for (let i = 1; i <= 7; i++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        responsavel: 'Operador',
        foto: i >= 3 ? mockFoto(`etapa-${i}`) : undefined
      });
    }

    ChecklistLimpezaService.aprovarLiberacaoLinhaEtapa7(chk.id, {
      usuario: { id: 'u1', username: 'operador1', name: 'Operador 1' }
    });

    // Simulando retorno posterior ao checklist ativo
    const chkRecuperado = ChecklistLimpezaService.getChecklists().find(c => c.id === chk.id);
    assert.ok(chkRecuperado);
    assert.strictEqual(chkRecuperado.linhaAptaParaRecebimento, true);

    // Permite preencher a etapa 8 agora
    const res8 = ChecklistLimpezaService.finalizarChecklistEtapa8(chkRecuperado.id, {
      tipoLimpeza: 'SUPERFICIAL',
      usuario: { id: 'u2', username: 'operador.tarde', name: 'Operador Tarde' }
    });

    assert.strictEqual(res8.success, true);
    assert.strictEqual(res8.checklist?.status, 'APROVADO');
  });

  // CENÁRIO 9: Etapa 8 com limpeza superficial
  it('Cenário 9: Etapa 8 com limpeza superficial finaliza sem exigir as 5 fotos', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-SUPERF-009',
      responsavel: 'Operador',
      dataExecucao: '2026-11-06',
      horarioInicio: '08:00'
    });

    for (let i = 1; i <= 7; i++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        foto: i >= 3 ? mockFoto(`etapa-${i}`) : undefined
      });
    }

    const res = ChecklistLimpezaService.finalizarChecklistEtapa8(chk.id, {
      tipoLimpeza: 'SUPERFICIAL',
      usuario: { id: 'op1', username: 'op.limpeza', name: 'Operador Limpeza' },
      parecer: 'Limpeza superficial da área externa da moega e chão da balança realizada com sucesso.'
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.checklist?.status, 'APROVADO');
    assert.strictEqual(res.checklist?.etapas[8].concluida, true);
    assert.strictEqual(res.checklist?.etapas[8].tipoLimpeza, 'SUPERFICIAL');
  });

  // CENÁRIO 10: Etapa 8 com limpeza completa e todas as 5 fotos
  it('Cenário 10: Etapa 8 com limpeza completa e todas as 5 fotos finaliza com êxito', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Rebenefício',
      lote: 'LOTE-COMPL-010',
      responsavel: 'Operador',
      dataExecucao: '2026-11-06',
      horarioInicio: '08:00'
    });

    for (let i = 1; i <= 7; i++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        foto: i >= 3 ? mockFoto(`etapa-${i}`) : undefined
      });
    }

    const cincoItens: Record<string, any> = {
      moega: { id: 'moega', numeroItem: 1, titulo: 'Moega', foto: mockFoto('moega'), concluido: true },
      interna_moega: { id: 'interna_moega', numeroItem: 2, titulo: 'Interna Moega', foto: mockFoto('interna'), concluido: true },
      pe_elevador: { id: 'pe_elevador', numeroItem: 3, titulo: 'Pé do Elevador', foto: mockFoto('elevador'), concluido: true },
      caixa_batedores: { id: 'caixa_batedores', numeroItem: 4, titulo: 'Caixa Batedores', foto: mockFoto('caixa'), concluido: true },
      imas_balanca: { id: 'imas_balanca', numeroItem: 5, titulo: 'Ímãs Balança', foto: mockFoto('imas'), concluido: true }
    };

    const res = ChecklistLimpezaService.finalizarChecklistEtapa8(chk.id, {
      tipoLimpeza: 'COMPLETA',
      itensLimpezaCompleta: cincoItens,
      usuario: { id: 'op1', username: 'op.completa', name: 'Operador Completa' }
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.checklist?.status, 'APROVADO');
    assert.strictEqual(res.checklist?.etapas[8].tipoLimpeza, 'COMPLETA');
    assert.strictEqual(res.checklist?.etapas[8].fotos?.length, 5);
  });

  // CENÁRIO 11: Tentativa de finalizar limpeza completa sem alguma foto
  it('Cenário 11: Tentativa de finalizar limpeza completa sem alguma foto deve ser impedida', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Expedição',
      lote: 'LOTE-INCOMPL-011',
      responsavel: 'Operador',
      dataExecucao: '2026-11-06',
      horarioInicio: '08:00'
    });

    for (let i = 1; i <= 7; i++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        foto: i >= 3 ? mockFoto(`etapa-${i}`) : undefined
      });
    }

    // Apenas 3 fotos preenchidas, 2 faltando
    const itensFaltando: Record<string, any> = {
      moega: { id: 'moega', numeroItem: 1, titulo: 'Moega', foto: mockFoto('moega'), concluido: true },
      interna_moega: { id: 'interna_moega', numeroItem: 2, titulo: 'Interna Moega', foto: mockFoto('interna'), concluido: true },
      pe_elevador: { id: 'pe_elevador', numeroItem: 3, titulo: 'Pé do Elevador', foto: mockFoto('elevador'), concluido: true }
    };

    const res = ChecklistLimpezaService.finalizarChecklistEtapa8(chk.id, {
      tipoLimpeza: 'COMPLETA',
      itensLimpezaCompleta: itensFaltando,
      usuario: { id: 'op1', username: 'op.teste', name: 'Operador Teste' }
    });

    assert.strictEqual(res.success, false);
    assert.ok(res.error?.includes('5 fotos obrigatórias'));
  });

  // CENÁRIO 12: Exclusão de fotos permitida inclusive após a aprovação da etapa 7
  it('Cenário 12: Exclusão de foto individual permitida mesmo após a aprovação da etapa 7 e atualização da etapa para pendente', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-FOTOS-012',
      responsavel: 'Operador',
      dataExecucao: '2026-11-06',
      horarioInicio: '08:00'
    });

    const fotoEtapa3 = mockFoto('etapa-3');
    for (let i = 1; i <= 7; i++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        foto: i === 3 ? fotoEtapa3 : (i >= 4 ? mockFoto(`etapa-${i}`) : undefined)
      });
    }

    // Aprova liberação da linha na etapa 7
    ChecklistLimpezaService.aprovarLiberacaoLinhaEtapa7(chk.id, {
      usuario: { id: 'ap1', username: 'aprovador', name: 'Aprovador' }
    });

    const chkAprovado = ChecklistLimpezaService.getChecklists().find(c => c.id === chk.id)!;
    assert.strictEqual(chkAprovado.linhaAptaParaRecebimento, true);

    // Exclusão da foto individual da etapa 3 permitida conforme nova regra
    const resRemocao = ChecklistLimpezaService.removerFotoEtapa(chk.id, 3, fotoEtapa3.id);
    assert.strictEqual(resRemocao.success, true);

    // Como etapa 3 tem foto obrigatória e ficou sem fotos, volta a indicar evidência pendente
    assert.strictEqual(resRemocao.checklist?.etapas[3].concluida, false);
    assert.strictEqual(resRemocao.checklist?.etapas[3].statusEtapa, 'EM_ANDAMENTO');
    assert.strictEqual(resRemocao.checklist?.etapas[3].fotos?.length, 0);

    // As demais etapas permanecem intactas
    assert.strictEqual(resRemocao.checklist?.etapas[4].concluida, true);
    assert.strictEqual(resRemocao.checklist?.etapas[7].concluida, true);
  });

  // CENÁRIO 13: Finalização da etapa 8 por diferentes usuários
  it('Cenário 13: Finalização da etapa 8 é permitida por qualquer usuário operacional autorizado', () => {
    const perfisParaTestar = [
      { id: 'usr-op-01', username: 'operador.joao', name: 'João Operador', role: 'operator' },
      { id: 'usr-sup-02', username: 'supervisor.maria', name: 'Maria Supervisora', role: 'supervisor' },
      { id: 'usr-filipe-03', username: 'filipe.gerente', name: 'Filipe Silva', role: 'manager' }
    ];

    perfisParaTestar.forEach((usuarioTeste, idx) => {
      const chk = ChecklistLimpezaService.criarNovoChecklist({
        linha: 'Rebenefício',
        lote: `LOTE-USER-${idx}-013`,
        responsavel: usuarioTeste.name,
        dataExecucao: '2026-11-06',
        horarioInicio: '08:00'
      });

      for (let i = 1; i <= 7; i++) {
        ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
          concluida: true,
          foto: i >= 3 ? mockFoto(`etapa-${i}`) : undefined
        });
      }

      const res = ChecklistLimpezaService.finalizarChecklistEtapa8(chk.id, {
        tipoLimpeza: 'SUPERFICIAL',
        usuario: usuarioTeste
      });

      assert.strictEqual(res.success, true, `Usuário ${usuarioTeste.username} deve conseguir finalizar Etapa 8`);
      assert.strictEqual(res.checklist?.status, 'APROVADO');
      assert.strictEqual(res.checklist?.etapas[8].responsavel, usuarioTeste.name);
    });
  });

  // CENÁRIO 14: Salvar automaticamente fotos da Limpeza Completa (Etapa 8) com persistência ao sair e retornar
  it('Cenário 14: Deve salvar automaticamente cada foto da Limpeza Completa e preservar o progresso ao sair e retornar', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-COMPL-SALVAR-014',
      responsavel: 'Operador Teste',
      dataExecucao: '2026-11-06',
      horarioInicio: '08:00'
    });

    for (let i = 1; i <= 7; i++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        foto: i >= 3 ? mockFoto(`etapa-${i}`) : undefined
      });
    }

    ChecklistLimpezaService.aprovarLiberacaoLinhaEtapa7(chk.id, {
      usuario: { id: 'ap1', username: 'aprovador', name: 'Aprovador' }
    });

    // Operador tira a foto da moega (atividade 1)
    const fotoMoega = mockFoto('foto-moega-item1');
    const resMoega = ChecklistLimpezaService.salvarFotoItemEtapa8(chk.id, 'moega', fotoMoega, {
      id: 'op1',
      username: 'op.joao',
      name: 'João Operador'
    });
    assert.strictEqual(resMoega.success, true);
    assert.strictEqual(resMoega.checklist?.etapas[8].itensLimpezaCompleta?.['moega']?.concluido, true);

    // Operador tira a foto interna da moega (atividade 2)
    const fotoInterna = mockFoto('foto-interna-item2');
    const resInterna = ChecklistLimpezaService.salvarFotoItemEtapa8(chk.id, 'interna_moega', fotoInterna, {
      id: 'op1',
      username: 'op.joao',
      name: 'João Operador'
    });
    assert.strictEqual(resInterna.success, true);

    // Simula saída do sistema / recarregamento do storage
    const chkRecarregado = ChecklistLimpezaService.getChecklists().find(c => c.id === chk.id);
    assert.ok(chkRecarregado);
    assert.strictEqual(chkRecarregado.etapas[8].tipoLimpeza, 'COMPLETA');
    assert.strictEqual(chkRecarregado.etapas[8].itensLimpezaCompleta?.['moega']?.concluido, true);
    assert.strictEqual(chkRecarregado.etapas[8].itensLimpezaCompleta?.['interna_moega']?.concluido, true);
    assert.strictEqual(chkRecarregado.etapas[8].concluida, false, 'Etapa 8 não deve estar concluída antes das 5 fotos');

    // Ao retornar, adiciona as 3 fotos restantes
    ['pe_elevador', 'caixa_batedores', 'imas_balanca'].forEach(itemId => {
      ChecklistLimpezaService.salvarFotoItemEtapa8(chk.id, itemId, mockFoto(`foto-${itemId}`), {
        id: 'op1',
        username: 'op.joao',
        name: 'João Operador'
      });
    });

    // Finaliza Etapa 8 com todas as 5 fotos salvas
    const chkPronto = ChecklistLimpezaService.getChecklists().find(c => c.id === chk.id)!;
    const resFinal = ChecklistLimpezaService.finalizarChecklistEtapa8(chk.id, {
      tipoLimpeza: 'COMPLETA',
      itensLimpezaCompleta: chkPronto.etapas[8].itensLimpezaCompleta,
      usuario: { id: 'op1', username: 'op.joao', name: 'João Operador' }
    });

    assert.strictEqual(resFinal.success, true);
    assert.strictEqual(resFinal.checklist?.status, 'APROVADO');
    assert.strictEqual(resFinal.checklist?.etapas[8].concluida, true);
    assert.strictEqual(resFinal.checklist?.etapas[8].fotos?.length, 5);
  });

  // CENÁRIO 15: Exclusão de checklist por usuário com permissão e exclusão de foto individual
  it('Cenário 15: Exclusão de checklist e exclusão individual de foto de item da Limpeza Completa', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Expedição',
      lote: 'LOTE-EXCLUSAO-015',
      responsavel: 'Operador',
      dataExecucao: '2026-11-06',
      horarioInicio: '08:00'
    });

    // Salva foto de item na etapa 8
    ChecklistLimpezaService.salvarFotoItemEtapa8(chk.id, 'moega', mockFoto('foto-moega'), {
      id: 'op1',
      username: 'op.joao',
      name: 'João Operador'
    });

    const chkComFoto = ChecklistLimpezaService.getChecklists().find(c => c.id === chk.id)!;
    assert.strictEqual(chkComFoto.etapas[8].itensLimpezaCompleta?.['moega']?.concluido, true);

    // Remove foto do item
    const resRemItem = ChecklistLimpezaService.removerFotoItemLimpezaCompletaEtapa8(chk.id, 'moega');
    assert.strictEqual(resRemItem.success, true);
    assert.strictEqual(resRemItem.checklist?.etapas[8].itensLimpezaCompleta?.['moega']?.concluido, false);
    assert.strictEqual(resRemItem.checklist?.etapas[8].itensLimpezaCompleta?.['moega']?.foto, undefined);

    // Exclusão do checklist por usuário com acesso ao módulo
    const usuarioAutorizado = {
      id: 'usr-1',
      username: 'op.joao',
      role: 'operator',
      permissions: {
        'logistica_armazem:subtab:limpeza_linha': ['view', 'edit']
      }
    };
    const resExc = ChecklistLimpezaService.excluirChecklist(chk.id, { usuario: usuarioAutorizado });
    assert.strictEqual(resExc.success, true);

    const chkExcluido = ChecklistLimpezaService.getChecklists().find(c => c.id === chk.id);
    assert.strictEqual(chkExcluido, undefined);
  });
});
