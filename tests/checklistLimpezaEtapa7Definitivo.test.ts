import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  ChecklistLimpezaService
} from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaService';
import {
  LINHAS_ARMAZEM_PRESET,
  ETAPAS_LIMPEZA_CONFIG,
  FotoAnexo
} from '../src/components/logisticaArmazem/checklistLimpeza/types';
import { notificationEngine } from '../src/services/notificationEngine';

// Mock de notificação
(notificationEngine as any).emitEvent = async () => 'notif-mock-ok';

describe('Checklist Limpeza da Linha — Correção Definitiva da Etapa 7', () => {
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

  it('1. A Etapa 7 deve poder ser concluída com foto comprobatória, parecer técnico OU confirmação direta sem bloquear o operador', () => {
    const checklist = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-REC-701',
      responsavel: 'Carlos Operador',
      responsavelId: 'usr-carlos',
      dataExecucao: '2026-11-05',
      horarioInicio: '08:00'
    });

    // Conclui etapas 1 e 2
    ChecklistLimpezaService.atualizarEtapa(checklist.id, 1, { concluida: true, responsavel: 'Carlos Operador' });
    ChecklistLimpezaService.atualizarEtapa(checklist.id, 2, { concluida: true, responsavel: 'Carlos Operador' });

    // Conclui etapas 3 a 6 com foto mock
    for (let etapa = 3; etapa <= 6; etapa++) {
      const mockFoto: FotoAnexo = {
        id: `FOTO-${etapa}`,
        url: 'data:image/jpeg;base64,mockfoto',
        nomeArquivo: `etapa_${etapa}.jpg`,
        enviadoEm: new Date().toISOString()
      };
      const res = ChecklistLimpezaService.atualizarEtapa(checklist.id, etapa, {
        concluida: true,
        responsavel: 'Carlos Operador',
        foto: mockFoto
      });
      assert.strictEqual(res.success, true, `Etapa ${etapa} deve concluir com foto`);
    }

    // Conclusão da Etapa 7 sem foto direta nem anotação customizada: NÃO bloqueia o operador, preenche parecer padrão
    const resDireto = ChecklistLimpezaService.atualizarEtapa(checklist.id, 7, {
      concluida: true,
      responsavel: 'Carlos Operador'
    });
    assert.strictEqual(resDireto.success, true, 'Etapa 7 deve concluir sem bloquear');
    assert.strictEqual(resDireto.checklist?.etapas[7]?.concluida, true);
    assert.strictEqual(resDireto.checklist?.etapas[7]?.statusEtapa, 'CONCLUIDA');
    assert.ok(resDireto.checklist?.etapas[7]?.observacoes?.includes('Limpeza e desimpregnação'));

    // Etapa 8 liberada automaticamente e checklist em AGUARDANDO_APROVACAO
    assert.strictEqual(resDireto.checklist?.etapaAtualLiberada, 8);
    assert.strictEqual(resDireto.checklist?.etapas[8]?.statusEtapa, 'EM_ANDAMENTO');
    assert.strictEqual(resDireto.checklist?.status, 'AGUARDANDO_APROVACAO');

    // Conclusão com anotação customizada
    const resComObs = ChecklistLimpezaService.atualizarEtapa(checklist.id, 7, {
      concluida: true,
      responsavel: 'Carlos Operador',
      observacoes: 'Ímãs da balança inspecionados e descontaminados. Remoção de partículas ferrosas realizada com sucesso.'
    });
    assert.strictEqual(resComObs.success, true);
    assert.strictEqual(resComObs.checklist?.etapas[7]?.concluida, true);
    assert.strictEqual(resComObs.checklist?.etapas[7]?.statusEtapa, 'CONCLUIDA');
    assert.strictEqual(resComObs.checklist?.etapas[7]?.observacoes?.includes('Ímãs da balança'), true);

    // Etapa 8 deve permanecer liberada automaticamente e checklist entrar em AGUARDANDO_APROVACAO
    assert.strictEqual(resComObs.checklist?.etapaAtualLiberada, 8);
    assert.strictEqual(resComObs.checklist?.etapas[8]?.statusEtapa, 'EM_ANDAMENTO');
    assert.strictEqual(resComObs.checklist?.status, 'AGUARDANDO_APROVACAO');
  });

  it('2. A Etapa 7 deve aceitar upload de foto (Câmera ou Galeria) e salvar no registro', () => {
    const checklist = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Rebenefício',
      lote: 'LOTE-REB-702',
      responsavel: 'Juliana Operadora',
      responsavelId: 'usr-juliana',
      dataExecucao: '2026-11-05',
      horarioInicio: '09:00'
    });

    // Conclui etapas 1 a 6
    ChecklistLimpezaService.atualizarEtapa(checklist.id, 1, { concluida: true, responsavel: 'Juliana Operadora' });
    ChecklistLimpezaService.atualizarEtapa(checklist.id, 2, { concluida: true, responsavel: 'Juliana Operadora' });
    for (let etapa = 3; etapa <= 6; etapa++) {
      ChecklistLimpezaService.atualizarEtapa(checklist.id, etapa, {
        concluida: true,
        responsavel: 'Juliana Operadora',
        observacoes: `Etapa ${etapa} executada e limpa.`
      });
    }

    // Anexa foto na Etapa 7
    const fotoImas: FotoAnexo = {
      id: 'FOTO-ETAPA-7-GALERIA',
      url: 'data:image/jpeg;base64,fotoimasgaleria',
      nomeArquivo: 'foto_imas_descontaminados.jpg',
      enviadoEm: new Date().toISOString()
    };

    const res = ChecklistLimpezaService.atualizarEtapa(checklist.id, 7, {
      concluida: true,
      responsavel: 'Juliana Operadora',
      foto: fotoImas,
      observacoes: 'Foto dos ímãs após varredura de segurança.'
    });

    assert.strictEqual(res.success, true);
    assert.strictEqual(res.checklist?.etapas[7]?.concluida, true);
    assert.strictEqual(res.checklist?.etapas[7]?.foto?.nomeArquivo, 'foto_imas_descontaminados.jpg');
    assert.strictEqual(res.checklist?.etapas[7]?.fotos?.length, 1);
    assert.strictEqual(res.checklist?.etapaAtualLiberada, 8);
  });

  it('3. Reabertura da Etapa 7 recua a etapa 8 para bloqueada e status volta para EM_ANDAMENTO', () => {
    const checklist = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Expedição',
      lote: 'LOTE-EXP-703',
      responsavel: 'Pedro Operador',
      responsavelId: 'usr-pedro',
      dataExecucao: '2026-11-05',
      horarioInicio: '10:00'
    });

    // Conclui etapas 1 a 7
    ChecklistLimpezaService.atualizarEtapa(checklist.id, 1, { concluida: true, responsavel: 'Pedro' });
    ChecklistLimpezaService.atualizarEtapa(checklist.id, 2, { concluida: true, responsavel: 'Pedro' });
    for (let i = 3; i <= 7; i++) {
      ChecklistLimpezaService.atualizarEtapa(checklist.id, i, {
        concluida: true,
        responsavel: 'Pedro',
        observacoes: `Etapa ${i} concluída com sucesso.`
      });
    }

    const ativoConcluido = ChecklistLimpezaService.getChecklists().find(c => c.id === checklist.id)!;
    assert.strictEqual(ativoConcluido.etapas[7].concluida, true);
    assert.strictEqual(ativoConcluido.etapaAtualLiberada, 8);
    assert.strictEqual(ativoConcluido.status, 'AGUARDANDO_APROVACAO');

    // Reabre a Etapa 7
    const resReabrir = ChecklistLimpezaService.atualizarEtapa(checklist.id, 7, {
      concluida: false,
      responsavel: 'Pedro',
      observacoes: 'Reabrindo etapa 7 para checagem adicional dos ímãs.'
    });

    assert.strictEqual(resReabrir.success, true);
    assert.strictEqual(resReabrir.checklist?.etapas[7].concluida, false);
    assert.strictEqual(resReabrir.checklist?.etapaAtualLiberada, 7);
    assert.strictEqual(resReabrir.checklist?.etapas[8].concluida, false);
    assert.strictEqual(resReabrir.checklist?.etapas[8].statusEtapa, 'BLOQUEADA');
    assert.strictEqual(resReabrir.checklist?.status, 'EM_ANDAMENTO');
  });

  it('4. Validação completa do ciclo nas três linhas homologadas: Recebimento, Rebenefício e Expedição', () => {
    for (const linha of LINHAS_ARMAZEM_PRESET) {
      const chk = ChecklistLimpezaService.criarNovoChecklist({
        linha,
        lote: `LOTE-${linha}-FINAL`,
        responsavel: 'Operador Teste',
        responsavelId: 'usr-op-teste',
        dataExecucao: '2026-11-05',
        horarioInicio: '11:00'
      });

      // Executa de 1 a 7
      for (let e = 1; e <= 7; e++) {
        const res = ChecklistLimpezaService.atualizarEtapa(chk.id, e, {
          concluida: true,
          responsavel: 'Operador Teste',
          observacoes: `Concluída etapa ${e} da linha ${linha}.`
        });
        assert.strictEqual(res.success, true, `Linha ${linha} etapa ${e} deve ser concluída`);
      }

      // Checa submissão
      const atual = ChecklistLimpezaService.getChecklists().find(c => c.id === chk.id)!;
      const checagem = ChecklistLimpezaService.podeSubmeterAprovacao(atual);
      assert.strictEqual(checagem.pode, true, `Linha ${linha} deve estar pronta para aprovação`);
      assert.strictEqual(atual.status, 'AGUARDANDO_APROVACAO');
      assert.strictEqual(atual.etapaAtualLiberada, 8);
    }
  });

  it('5. A Etapa 7 deve possuir o texto descritivo oficial de aprovação e liberação da linha', () => {
    const etapa7Def = ETAPAS_LIMPEZA_CONFIG.find(e => e.numero === 7);
    assert.ok(etapa7Def, 'Etapa 7 deve existir na configuração');
    assert.strictEqual(etapa7Def.titulo, 'Aprovação e liberação da linha para recebimento de grãos');
    assert.strictEqual(etapa7Def.descricao, 'Aprovação e liberação da linha para recebimento de grãos.');
  });
});
