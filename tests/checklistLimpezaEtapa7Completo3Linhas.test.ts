import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  ChecklistLimpezaService,
  sanitizeFirestoreDoc
} from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaService';
import {
  LINHAS_ARMAZEM_PRESET,
  FotoAnexo,
  LinhaOperacaoArmazem
} from '../src/components/logisticaArmazem/checklistLimpeza/types';
import { notificationEngine } from '../src/services/notificationEngine';

(notificationEngine as any).emitEvent = async () => 'notif-ok';

describe('Checklist Limpeza da Linha — Conclusão da Etapa 7 e Liberação da Etapa 8 nas 3 Linhas', () => {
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

  const linhas: LinhaOperacaoArmazem[] = ['Recebimento', 'Rebenefício', 'Expedição'];

  linhas.forEach((linha, idx) => {
    it(`Deve concluir a Etapa 7 com foto e anotações na linha ${linha} e liberar a Etapa 8`, () => {
      const checklist = ChecklistLimpezaService.criarNovoChecklist({
        linha,
        lote: `LOTE-${linha.toUpperCase()}-00${idx + 1}`,
        responsavel: `Operador ${linha}`,
        responsavelId: `usr-${linha.toLowerCase()}`,
        dataExecucao: '2026-11-05',
        horarioInicio: '07:30'
      });

      // Conclui etapas 1 a 6 (Etapas 2 a 6 com foto)
      ChecklistLimpezaService.atualizarEtapa(checklist.id, 1, { concluida: true, responsavel: `Operador ${linha}` });

      // Conclui etapas 2 a 6 com foto
      for (let etapa = 2; etapa <= 6; etapa++) {
        const foto: FotoAnexo = {
          id: `FOTO-${linha}-${etapa}`,
          url: `data:image/jpeg;base64,mockfoto${etapa}`,
          nomeArquivo: `foto_etapa_${etapa}.jpg`,
          enviadoEm: new Date().toISOString()
        };
        const res = ChecklistLimpezaService.atualizarEtapa(checklist.id, etapa, {
          concluida: true,
          responsavel: `Operador ${linha}`,
          foto
        });
        assert.strictEqual(res.success, true);
      }

      // Etapa 7 deve estar liberada para execução
      const chkAntes7 = ChecklistLimpezaService.getChecklistById(checklist.id)!;
      assert.strictEqual(chkAntes7.etapaAtualLiberada, 7);
      assert.strictEqual(chkAntes7.etapas[7].statusEtapa, 'EM_ANDAMENTO');

      // Conclui Etapa 7 (Organização dos materiais e utensílios) com anotações
      const foto7: FotoAnexo = {
        id: `FOTO-ETAPA-7-${linha}`,
        url: `data:image/jpeg;base64,mockfoto7${linha}`,
        nomeArquivo: `foto_organizacao_${linha.toLowerCase()}.jpg`,
        enviadoEm: new Date().toISOString()
      };

      const res7 = ChecklistLimpezaService.atualizarEtapa(checklist.id, 7, {
        concluida: true,
        responsavel: `Operador ${linha}`,
        foto: foto7,
        observacoes: `Materiais e utensílios organizados na linha ${linha}.`
      });

      assert.strictEqual(res7.success, true);
      assert.strictEqual(res7.checklist?.etapas[7].concluida, true);
      assert.strictEqual(res7.checklist?.etapas[7].statusEtapa, 'CONCLUIDA');
      assert.strictEqual(res7.checklist?.etapas[7].foto?.nomeArquivo, `foto_organizacao_${linha.toLowerCase()}.jpg`);
      assert.strictEqual(res7.checklist?.etapas[7].responsavel, `Operador ${linha}`);
      assert.ok(res7.checklist?.etapas[7].dataHoraConclusao);

      // Etapa 8 deve estar liberada
      assert.strictEqual(res7.checklist?.etapaAtualLiberada, 8);
      assert.strictEqual(res7.checklist?.etapas[8].statusEtapa, 'EM_ANDAMENTO');
      assert.strictEqual(res7.checklist?.status, 'AGUARDANDO_APROVACAO');

      // Validação de submissão à aprovação (podeSubmeterAprovacao)
      const podeAprovar = ChecklistLimpezaService.podeSubmeterAprovacao(res7.checklist!);
      assert.strictEqual(podeAprovar.pode, true);
      assert.strictEqual(podeAprovar.pendencias.length, 0);
    });

    it(`Deve concluir a Etapa 7 sem foto direta (confirmação operacional) na linha ${linha} e liberar a Etapa 8`, () => {
      const checklist = ChecklistLimpezaService.criarNovoChecklist({
        linha,
        lote: `LOTE-CONF-${idx + 1}`,
        responsavel: `Fiscal ${linha}`,
        responsavelId: `usr-fiscal-${linha.toLowerCase()}`,
        dataExecucao: '2026-11-05',
        horarioInicio: '08:00'
      });

      // Conclui 1 a 6
      ChecklistLimpezaService.atualizarEtapa(checklist.id, 1, { concluida: true, responsavel: `Fiscal ${linha}` });
      for (let etapa = 2; etapa <= 6; etapa++) {
        ChecklistLimpezaService.atualizarEtapa(checklist.id, etapa, {
          concluida: true,
          responsavel: `Fiscal ${linha}`,
          observacoes: `Etapa ${etapa} limpa`,
          foto: {
            id: `FOTO-COMP-${idx}-${etapa}`,
            url: `data:image/jpeg;base64,comp${idx}${etapa}`,
            nomeArquivo: `foto_comp_${etapa}.jpg`,
            enviadoEm: new Date().toISOString()
          }
        });
      }

      // Conclui Etapa 7 sem foto (etapa de verificação/organização): não bloqueia
      const res7 = ChecklistLimpezaService.atualizarEtapa(checklist.id, 7, {
        concluida: true,
        responsavel: `Fiscal ${linha}`,
        observacoes: 'Utensílios recolhidos e armazenados em local apropriado.'
      });

      assert.strictEqual(res7.success, true);
      assert.strictEqual(res7.checklist?.etapas[7].concluida, true);
      assert.strictEqual(res7.checklist?.etapas[7].statusEtapa, 'CONCLUIDA');
      assert.ok(res7.checklist?.etapas[7].observacoes?.length! > 0);

      // Etapa 8 liberada
      assert.strictEqual(res7.checklist?.etapaAtualLiberada, 8);
      assert.strictEqual(res7.checklist?.etapas[8].statusEtapa, 'EM_ANDAMENTO');
      assert.strictEqual(res7.checklist?.status, 'AGUARDANDO_APROVACAO');

      const podeAprovar = ChecklistLimpezaService.podeSubmeterAprovacao(res7.checklist!);
      assert.strictEqual(podeAprovar.pode, true);
    });
  });

  it('Deve manter a integridade dos dados e fotos após reload/F5 (persistência no LocalStorage e sanitização)', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-RELOAD-99',
      responsavel: 'Operador Persistente'
    });

    for (let i = 1; i <= 6; i++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        responsavel: 'Operador Persistente',
        observacoes: `Etapa ${i} OK`,
        foto: i >= 2 ? {
          id: `FOTO-RELOAD-${i}`,
          url: `data:image/jpeg;base64,reload${i}`,
          nomeArquivo: `foto_reload_${i}.jpg`,
          enviadoEm: new Date().toISOString()
        } : undefined
      });
    }

    const foto: FotoAnexo = {
      id: 'FOTO-PERSISTENCIA',
      url: 'data:image/jpeg;base64,persistida',
      nomeArquivo: 'foto_imas_persistida.jpg',
      enviadoEm: new Date().toISOString()
    };

    ChecklistLimpezaService.atualizarEtapa(chk.id, 7, {
      concluida: true,
      responsavel: 'Operador Persistente',
      foto,
      observacoes: 'Desimpregnação completa.'
    });

    // Simula reload (limpando cache de memória do serviço)
    (ChecklistLimpezaService as any).cachedChecklists = null;

    const recuperado = ChecklistLimpezaService.getChecklistById(chk.id)!;
    assert.ok(recuperado, 'Checklist deve existir no storage após reload');
    assert.strictEqual(recuperado.etapas[7].concluida, true);
    assert.strictEqual(recuperado.etapas[7].foto?.nomeArquivo, 'foto_imas_persistida.jpg');
    assert.strictEqual(recuperado.etapas[7].observacoes, 'Desimpregnação completa.');
    assert.strictEqual(recuperado.etapaAtualLiberada, 8);
    assert.strictEqual(recuperado.etapas[8].statusEtapa, 'EM_ANDAMENTO');
    assert.strictEqual(recuperado.status, 'AGUARDANDO_APROVACAO');
  });

  it('sanitizeFirestoreDoc deve limpar recursivamente arrays e objetos com undefined para a Firestore', () => {
    const docComUndefined = {
      id: 'TEST-DOC',
      lote: 'LOTE-1',
      valorIndefinido: undefined,
      historico: [
        { id: 'EVT-1', acao: 'Teste', statusAnterior: undefined, statusNovo: 'EM_ANDAMENTO' },
        { id: 'EVT-2', detalhes: undefined }
      ],
      etapas: {
        7: {
          numero: 7,
          motivoReprovacao: undefined,
          fotos: [
            { id: 'F1', url: 'http://foto', tamanhoBytes: undefined }
          ]
        }
      }
    };

    const sanitizado = sanitizeFirestoreDoc(docComUndefined);

    // Deve substituir undefined por null
    assert.strictEqual(sanitizado.valorIndefinido, null);
    assert.strictEqual(sanitizado.historico[0].statusAnterior, null);
    assert.strictEqual(sanitizado.historico[0].statusNovo, 'EM_ANDAMENTO');
    assert.strictEqual(sanitizado.historico[1].detalhes, null);
    assert.strictEqual((sanitizado.etapas[7] as any).motivoReprovacao, null);
    assert.strictEqual((sanitizado.etapas[7] as any).fotos[0].tamanhoBytes, null);

    // Não pode conter nenhum undefined
    const jsonStr = JSON.stringify(sanitizado);
    assert.strictEqual(jsonStr.includes('undefined'), false);
  });
});

