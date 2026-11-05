import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  ChecklistLimpezaService,
  isUsuarioAutorizadoAprovacaoFilipe
} from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaService';
import { canUserApproveEtapa8Limpeza } from '../src/rbac';
import { LinhaOperacaoArmazem } from '../src/components/logisticaArmazem/checklistLimpeza/types';
import { notificationEngine } from '../src/services/notificationEngine';

// Stub do NotificationEngine para evitar chamadas de rede no ambiente de testes
(notificationEngine as any).emitEvent = async (params: any) => {
  return 'notif-mock-' + params.deduplicationKey;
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

describe('Checklist Limpeza da Linha — Finalização Efetiva na Etapa 8 nas 3 Linhas', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  const linhasParaTestar: LinhaOperacaoArmazem[] = ['Recebimento', 'Rebenefício', 'Expedição'];

  linhasParaTestar.forEach(linha => {
    it(`Deve finalizar o checklist da linha ${linha} na Etapa 8 sem exigir a seção opcional de conferência técnica`, () => {
      const loteTeste = `LOTE-${linha.toUpperCase()}-2026-FINAL`;
      const usuarioOperador = {
        id: 'usr-operador-01',
        username: 'operador.silva',
        name: 'Operador Silva',
        displayName: 'Operador Silva',
        role: 'operator'
      };

      // 1. Inicia a limpeza na linha
      const criado = ChecklistLimpezaService.criarNovoChecklist({
        linha,
        lote: loteTeste,
        responsavel: usuarioOperador.name,
        responsavelId: usuarioOperador.id,
        responsavelUsername: usuarioOperador.username,
        dataExecucao: '2026-11-05',
        horarioInicio: '08:30'
      });

      assert.strictEqual(criado.linha, linha);
      assert.strictEqual(criado.lote, loteTeste);
      assert.strictEqual(criado.status, 'EM_ANDAMENTO');

      // Linha deve estar com status EM_LIMPEZA
      let statusLinhas = ChecklistLimpezaService.getStatusLinhasOperacao();
      assert.strictEqual(statusLinhas[linha].status, 'EM_LIMPEZA');

      // 2. Executa as etapas anteriores 1 a 7
      for (let i = 1; i <= 7; i++) {
        const resEtapa = ChecklistLimpezaService.atualizarEtapa(criado.id, i, {
          concluida: true,
          responsavel: usuarioOperador.name,
          usuarioAtivo: usuarioOperador,
          observacoes: `Concluída etapa ${i}`,
          foto: i >= 3 && i <= 7 ? {
            id: `foto-${linha}-${i}`,
            url: `data:image/jpeg;base64,mockfoto_${linha}_${i}`,
            nomeArquivo: `foto_etapa_${i}.jpg`,
            enviadoEm: new Date().toISOString()
          } : undefined
        });
        assert.strictEqual(resEtapa.success, true);
      }

      // Verifica que Etapa 8 está liberada
      const checklistPronto = ChecklistLimpezaService.getChecklistById(criado.id)!;
      assert.strictEqual(checklistPronto.etapaAtualLiberada, 8);

      const statusSubmissao = ChecklistLimpezaService.podeSubmeterAprovacao(checklistPronto);
      assert.strictEqual(statusSubmissao.pode, true, 'Checklist deve estar apto para finalização');
      assert.strictEqual(statusSubmissao.pendencias.length, 0);

      // 3. Finaliza diretamente na Etapa 8 sem preencher parecer ou assinatura da seção opcional
      const usuarioAprovadorConectado = {
        id: 'usr-filipe-001',
        username: 'filipe.alves',
        name: 'Filipe Alves',
        displayName: 'Filipe Alves',
        role: 'requester',
        cargo: 'Encarregado de Armazém'
      };

      const resFinalizacao = ChecklistLimpezaService.finalizarChecklistEtapa8(criado.id, {
        usuario: usuarioAprovadorConectado,
        horarioConclusao: '10:45'
      });

      assert.strictEqual(resFinalizacao.success, true, 'Finalização na Etapa 8 deve ser bem-sucedida');

      const checklistFinalizado = resFinalizacao.checklist!;

      // 4. Validação do status alterado para Finalizado/Aprovado
      assert.strictEqual(checklistFinalizado.status, 'APROVADO', 'Status deve ser APROVADO');
      assert.strictEqual(checklistFinalizado.horarioConclusao, '10:45');
      assert.strictEqual(checklistFinalizado.etapas[8].concluida, true);
      assert.strictEqual(checklistFinalizado.etapas[8].statusEtapa, 'CONCLUIDA');
      assert.strictEqual(checklistFinalizado.etapas[8].lote, loteTeste);
      assert.strictEqual(checklistFinalizado.etapas[8].responsavel, 'Filipe Alves');

      // 5. Validação da aprovação e responsável registrado
      assert.ok(checklistFinalizado.aprovacaoFinal);
      assert.strictEqual(checklistFinalizado.aprovacaoFinal.decisao, 'APROVADO');
      assert.strictEqual(checklistFinalizado.aprovacaoFinal.nomeAprovador, 'Filipe Alves');
      assert.strictEqual(checklistFinalizado.aprovacaoFinal.conferidoPorFilipe, true);
      assert.ok(checklistFinalizado.aprovacaoFinal.dataHora);

      // 6. Registro deve estar na lista de Salvos e Finalizados
      const finalizados = ChecklistLimpezaService.getChecklistsFinalizados();
      const salvo = finalizados.find(f => f.id === criado.id);
      assert.ok(salvo, 'Registro deve estar presente na lista de finalizados');
      assert.strictEqual(salvo.lote, loteTeste);
      assert.strictEqual(salvo.linha, linha);

      // 7. A linha operacional correspondente deve estar LIBERADA para novos processos
      statusLinhas = ChecklistLimpezaService.getStatusLinhasOperacao();
      assert.strictEqual(statusLinhas[linha].status, 'LIBERADA', `A linha ${linha} deve estar liberada`);
      assert.strictEqual(statusLinhas[linha].checklistAtivo, undefined);
      assert.strictEqual(statusLinhas[linha].ultimoFinalizado?.id, criado.id);
      assert.strictEqual(statusLinhas[linha].ultimoFinalizado?.lote, loteTeste);

      // 8. Simulação de recarga da página (F5): Dados devem permanecer no localStorage
      const doStorage = ChecklistLimpezaService.getChecklistById(criado.id);
      assert.ok(doStorage);
      assert.strictEqual(doStorage.status, 'APROVADO');
      assert.strictEqual(doStorage.lote, loteTeste);
      assert.strictEqual(doStorage.linha, linha);
      assert.strictEqual(doStorage.aprovacaoFinal?.nomeAprovador, 'Filipe Alves');

      // Todas as 7 fotos e etapas devem continuar preservadas
      for (let i = 1; i <= 7; i++) {
        assert.strictEqual(doStorage.etapas[i].concluida, true);
        if (i >= 3 && i <= 7) {
          assert.ok(doStorage.etapas[i].foto?.url, `Foto da etapa ${i} deve ser preservada`);
        }
      }
    });
  });

  it('Deve permitir aprovação com parecer técnico opcional na Etapa 8 e registrar as observações', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-REC-PARECER-01',
      responsavel: 'Operador Marcos'
    });

    for (let i = 1; i <= 7; i++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        observacoes: 'ok',
        foto: {
          id: `foto-${i}`,
          url: `data:image/jpeg;base64,mock${i}`,
          nomeArquivo: `foto_${i}.jpg`,
          enviadoEm: new Date().toISOString()
        }
      });
    }

    const parecerTecnico = 'Inspeção presencial realizada. Moega e ímãs 100% higienizados.';
    const res = ChecklistLimpezaService.finalizarChecklistEtapa8(chk.id, {
      usuario: {
        id: 'usr-filipe',
        username: 'filipe.alves',
        name: 'Filipe Alves'
      },
      parecer: parecerTecnico,
      horarioConclusao: '11:15'
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.checklist?.aprovacaoFinal?.parecer, parecerTecnico);
    assert.strictEqual(res.checklist?.etapas[8].observacoes, parecerTecnico);
    assert.strictEqual(res.checklist?.status, 'APROVADO');
  });

  it('Não deve permitir finalizar se houver pendências obrigatórias nas etapas 1 a 7', () => {
    const chkIncompleto = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Expedição',
      lote: 'LOTE-EXP-INCOMPLETO',
      responsavel: 'Operador Teste'
    });

    // Conclui apenas etapas 1 e 2 (deixando 3 a 7 pendentes)
    ChecklistLimpezaService.atualizarEtapa(chkIncompleto.id, 1, { concluida: true, observacoes: 'ok' });
    ChecklistLimpezaService.atualizarEtapa(chkIncompleto.id, 2, { concluida: true, observacoes: 'ok' });

    const res = ChecklistLimpezaService.finalizarChecklistEtapa8(chkIncompleto.id, {
      usuario: { username: 'filipe', name: 'Filipe Alves' }
    });

    assert.strictEqual(res.success, false);
    assert.ok(res.error?.includes('Não é permitido finalizar'));
    assert.ok(res.error?.includes('pendências'));

    // O status deve permanecer EM_ANDAMENTO e a linha ocupada
    const estado = ChecklistLimpezaService.getChecklistById(chkIncompleto.id)!;
    assert.notStrictEqual(estado.status, 'APROVADO');
  });
});

