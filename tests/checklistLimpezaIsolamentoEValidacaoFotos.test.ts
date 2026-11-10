import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { ChecklistLimpezaService } from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaService';
import {
  FotoAnexo,
  getFotosEtapa,
  isFotoAnexoValida
} from '../src/components/logisticaArmazem/checklistLimpeza/types';
import { notificationEngine } from '../src/services/notificationEngine';

(notificationEngine as any).emitEvent = async (params: any) => {
  return 'notif-mock-' + (params.deduplicationKey || 'default');
};

class LocalStorageMock {
  private store: Record<string, string> = {};
  getItem(key: string): string | null {
    return this.store[key] ?? null;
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

const makeFoto = (id: string, tag: string): FotoAnexo => ({
  id,
  url: `data:image/jpeg;base64,VALIDIMAGE_${tag}_${id}_BASE64DATA`,
  nomeArquivo: `${tag}_${id}.jpg`,
  enviadoEm: '2026-11-10T10:00:00.000Z',
  tamanhoBytes: 24576
});

describe('Checklist Limpeza — Bloqueio sem Foto, Servidor e Isolamento entre Checklists', () => {
  beforeEach(() => {
    localStorage.clear();
    (ChecklistLimpezaService as any).cachedChecklists = null;
    (ChecklistLimpezaService as any).quotaFallbackActive = false;
    (ChecklistLimpezaService as any).serverPersistOverride = null;
  });

  afterEach(() => {
    (ChecklistLimpezaService as any).serverPersistOverride = null;
  });

  it('TESTE 1: Bloqueia confirmação das etapas 2 a 6 sem foto válida (mesmo com observações/URL inválida) e impede avanço se o servidor falhar', async () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-FOTO-OBRIG',
      responsavel: 'Operador PC',
      responsavelId: 'usr-op-1',
      dataExecucao: '2026-11-10',
      horarioInicio: '08:00'
    });

    // Etapa 1 não exige foto
    const res1 = await ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(chk.id, 1, {
      concluida: true,
      responsavel: 'Operador PC'
    });
    assert.strictEqual(res1.success, true);

    // Tenta concluir Etapa 2 com observações mas SEM foto -> DEVE FALHAR
    const res2SemFoto = await ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(chk.id, 2, {
      concluida: true,
      responsavel: 'Operador PC',
      observacoes: 'Tentando pular foto apenas com observação'
    });
    assert.strictEqual(res2SemFoto.success, false, 'Etapa 2 com observações mas sem foto não pode concluir');
    assert.ok(res2SemFoto.error?.includes('obrigatório registrar a fotografia da Etapa 2'));

    let atual = ChecklistLimpezaService.getChecklistById(chk.id)!;
    assert.strictEqual(atual.etapas[2].concluida, false);
    assert.strictEqual(atual.etapaAtualLiberada, 2, 'Não deve liberar Etapa 3 sem foto da Etapa 2');

    // URL inválida ou vazia também deve ser rejeitada
    assert.strictEqual(isFotoAnexoValida({ id: 'bad', url: 'data:img', nomeArquivo: 'x.jpg', enviadoEm: '' }), false);
    const res2UrlInvalida = await ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(chk.id, 2, {
      concluida: true,
      responsavel: 'Operador PC',
      foto: { id: 'bad-foto', url: 'blob:http://localhost/temp', nomeArquivo: 'temp.jpg', enviadoEm: new Date().toISOString() }
    });
    assert.strictEqual(res2UrlInvalida.success, false, 'Foto temporária blob/inválida não pode ser aceita');

    // Simula falha de persistência no servidor ao enviar foto da Etapa 2
    (ChecklistLimpezaService as any).serverPersistOverride = async () => {
      throw new Error('Falha simulada de rede ao salvar no Firestore');
    };
    const res2ErroServidor = await ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(chk.id, 2, {
      concluida: true,
      responsavel: 'Operador PC',
      foto: makeFoto('F-ERR-2', 'etapa2')
    });
    assert.strictEqual(res2ErroServidor.success, false, 'Erro no servidor deve bloquear confirmação da etapa');
    assert.ok(res2ErroServidor.error?.includes('Falha') || res2ErroServidor.error?.includes('servidor'));

    // Verifica rollback local: Etapa 2 não foi concluída e não liberou Etapa 3
    atual = ChecklistLimpezaService.getChecklistById(chk.id)!;
    assert.strictEqual(atual.etapas[2].concluida, false, 'Rollback deve reverter conclusão quando servidor falha');
    assert.strictEqual(atual.etapaAtualLiberada, 2, 'Não deve avançar etapaAtualLiberada quando servidor falha');

    // Restaura servidor e verifica etapas 2 a 6: sem foto todas falham; com foto e servidor OK todas concluem
    (ChecklistLimpezaService as any).serverPersistOverride = null;
    for (let etapa = 2; etapa <= 6; etapa++) {
      const bloqueadaSemFoto = ChecklistLimpezaService.atualizarEtapa(chk.id, etapa, {
        concluida: true,
        responsavel: 'Operador PC',
        observacoes: `Texto na etapa ${etapa}`
      });
      assert.strictEqual(bloqueadaSemFoto.success, false, `Etapa ${etapa} deve bloquear confirmação sem foto`);

      const sucessoComFoto = await ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(chk.id, etapa, {
        concluida: true,
        responsavel: 'Operador PC',
        foto: makeFoto(`F-OK-${etapa}`, `etapa${etapa}`)
      });
      assert.strictEqual(sucessoComFoto.success, true, `Etapa ${etapa} deve concluir após salvar foto no servidor`);
      assert.strictEqual(sucessoComFoto.checklist?.etapas[etapa].foto?.salvaNoServidor, true);
    }

    atual = ChecklistLimpezaService.getChecklistById(chk.id)!;
    assert.strictEqual(atual.etapaAtualLiberada, 7);

    // Se foto da Etapa 4 for removida depois, podeSubmeterAprovacao deve acusar ausência da Etapa 4 nas pendências
    atual.etapas[4].foto = undefined;
    atual.etapas[4].fotos = [];
    const checkSubmit = ChecklistLimpezaService.podeSubmeterAprovacao(atual);
    assert.strictEqual(checkSubmit.pode, false, 'Não deve liberar submissão se alguma etapa 2-6 ficar sem foto');
    assert.ok(checkSubmit.pendencias.some(p => p.includes('Etapa 4')));
  });

  it('TESTE 2: Isolamento rigoroso entre Checklists A, B e C — nenhuma foto vaza e duplicatas legadas são saneadas sem apagar originais', async () => {
    const chkA = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-A',
      responsavel: 'Operador A',
      dataExecucao: '2026-11-08',
      horarioInicio: '08:00'
    });

    await ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(chkA.id, 1, {
      concluida: true,
      responsavel: 'Operador A'
    });
    await ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(chkA.id, 2, {
      concluida: true,
      responsavel: 'Operador A',
      foto: makeFoto('FOTO-EXCLUSIVA-A2', 'chkA_et2')
    });

    // Cria Checklist B -> deve nascer 100% zerado de fotos
    const chkB = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Rebenefício',
      lote: 'LOTE-B',
      responsavel: 'Operador B',
      dataExecucao: '2026-11-09',
      horarioInicio: '09:00'
    });

    for (let e = 1; e <= 8; e++) {
      assert.strictEqual(ChecklistLimpezaService.getFotosDaEtapa(chkB.id, e).length, 0, `Checklist B etapa ${e} deve iniciar sem fotos`);
    }

    // Insere foto exclusiva no Checklist B
    await ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(chkB.id, 1, {
      concluida: true,
      responsavel: 'Operador B'
    });
    await ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(chkB.id, 2, {
      concluida: true,
      responsavel: 'Operador B',
      foto: makeFoto('FOTO-EXCLUSIVA-B2', 'chkB_et2')
    });

    // Verifica isolamento estrito entre A e B
    const fotosA2 = ChecklistLimpezaService.getFotosDaEtapa(chkA.id, 2);
    const fotosB2 = ChecklistLimpezaService.getFotosDaEtapa(chkB.id, 2);
    assert.strictEqual(fotosA2.length, 1);
    assert.strictEqual(fotosB2.length, 1);
    assert.strictEqual(fotosA2[0].id, 'FOTO-EXCLUSIVA-A2');
    assert.strictEqual(fotosA2[0].checklistId, chkA.id);
    assert.strictEqual(fotosB2[0].id, 'FOTO-EXCLUSIVA-B2');
    assert.strictEqual(fotosB2[0].checklistId, chkB.id);

    // Simula dado legado/corrompido onde Checklist C recebeu foto clonada de Checklist A (mesmo ID de foto do Checklist A ou checklistId estrangeiro)
    const chkC = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Expedição',
      lote: 'LOTE-C',
      responsavel: 'Operador C',
      dataExecucao: '2026-11-10',
      horarioInicio: '10:00'
    });
    const listaAtual = ChecklistLimpezaService.getChecklists().map(c => {
      if (c.id !== chkC.id) return c;
      return {
        ...c,
        etapas: {
          ...c.etapas,
          2: {
            ...c.etapas[2],
            concluida: true,
            foto: { ...fotosA2[0] }, // Vazamento com ID e checklistId de A!
            fotos: [
              { ...fotosA2[0] },
              {
                id: 'FOTO-AUTO-LEAK-999',
                url: fotosA2[0].url,
                nomeArquivo: 'vazamento.jpg',
                enviadoEm: '2026-11-10T10:05:00.000Z',
                checklistId: chkA.id, // pertence a A, não a C!
                etapaNumero: 2
              }
            ]
          }
        }
      };
    });
    localStorage.setItem('caprinexus_checklist_limpeza_linha', JSON.stringify(listaAtual));
    (ChecklistLimpezaService as any).cachedChecklists = null;

    // Recarrega e verifica que saneamento removeu fotos estrangeiras de C SEM afetar Checklist A
    const recarregadoC = ChecklistLimpezaService.getChecklistById(chkC.id)!;
    const recarregadoA = ChecklistLimpezaService.getChecklistById(chkA.id)!;
    assert.strictEqual(getFotosEtapa(recarregadoC.etapas[2], chkC.id, 2).length, 0, 'Fotos estrangeiras em C devem ser bloqueadas/removidas');
    assert.strictEqual(recarregadoC.etapas[2].concluida, false, 'Etapa de C que ficou sem foto válida deve perder conclusão');
    assert.strictEqual(getFotosEtapa(recarregadoA.etapas[2], chkA.id, 2).length, 1, 'Foto legítima de A deve ser preservada intacta');
    assert.strictEqual(getFotosEtapa(recarregadoA.etapas[2], chkA.id, 2)[0].id, 'FOTO-EXCLUSIVA-A2');
  });

  it('TESTE 3: Persistência real após reload/F5 mantendo vínculo exclusivo por checklist e etapa', async () => {
    const chk1 = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-PERSIST-1',
      responsavel: 'Ana',
      dataExecucao: '2026-11-10',
      horarioInicio: '07:30'
    });
    const chk2 = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Rebenefício',
      lote: 'LOTE-PERSIST-2',
      responsavel: 'Bruno',
      dataExecucao: '2026-11-10',
      horarioInicio: '07:45'
    });

    await ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(chk1.id, 1, { concluida: true, responsavel: 'Ana' });
    await ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(chk1.id, 2, {
      concluida: true,
      responsavel: 'Ana',
      foto: makeFoto('F-P1-ET2', 'chk1_reload')
    });

    await ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(chk2.id, 1, { concluida: true, responsavel: 'Bruno' });

    // Simula F5 completo limpando cache em memória
    (ChecklistLimpezaService as any).cachedChecklists = null;
    (ChecklistLimpezaService as any).quotaFallbackActive = false;

    const fotosChk1 = ChecklistLimpezaService.getFotosDaEtapa(chk1.id, 2);
    const fotosChk2 = ChecklistLimpezaService.getFotosDaEtapa(chk2.id, 2);
    assert.strictEqual(fotosChk1.length, 1);
    assert.strictEqual(fotosChk1[0].id, 'F-P1-ET2');
    assert.strictEqual(fotosChk1[0].checklistId, chk1.id);
    assert.strictEqual(fotosChk1[0].etapaNumero, 2);
    assert.strictEqual(fotosChk1[0].etapaId, `${chk1.id}_etapa_2`);
    assert.strictEqual(fotosChk1[0].salvaNoServidor, true);
    assert.strictEqual(fotosChk2.length, 0, 'Checklist 2 deve continuar sem nenhuma foto após reload');
  });

  it('TESTE 4: Execução simultânea por dois usuários e verificação de isolamento no componente React (PC e Mobile)', async () => {
    const chkUserA = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-CONC-A',
      responsavel: 'Lucas PC',
      responsavelId: 'usr-lucas'
    });
    const chkUserB = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Expedição',
      lote: 'LOTE-CONC-B',
      responsavel: 'Mariana Mobile',
      responsavelId: 'usr-mariana'
    });

    await Promise.all([
      ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(chkUserA.id, 1, { concluida: true, responsavel: 'Lucas PC' }),
      ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(chkUserB.id, 1, { concluida: true, responsavel: 'Mariana Mobile' })
    ]);

    await Promise.all([
      ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(chkUserA.id, 2, {
        concluida: true,
        responsavel: 'Lucas PC',
        foto: makeFoto('F-USER-A', 'lucas_pc')
      }),
      ChecklistLimpezaService.executarEtapaComConfirmacaoServidor(chkUserB.id, 2, {
        concluida: true,
        responsavel: 'Mariana Mobile',
        foto: makeFoto('F-USER-B', 'mariana_mob')
      })
    ]);

    const resA = ChecklistLimpezaService.getChecklistById(chkUserA.id)!;
    const resB = ChecklistLimpezaService.getChecklistById(chkUserB.id)!;
    assert.strictEqual(getFotosEtapa(resA.etapas[2], chkUserA.id, 2).map(f => f.id).join(','), 'F-USER-A');
    assert.strictEqual(getFotosEtapa(resB.etapas[2], chkUserB.id, 2).map(f => f.id).join(','), 'F-USER-B');

    // Garante no código da UI que os IDs/keys/refs são isolados por checklist e há reset ao trocar de checklist
    const tabPath = path.join(process.cwd(), 'src/components/logisticaArmazem/checklistLimpeza/ChecklistLimpezaLinhaTab.tsx');
    const tabCode = fs.readFileSync(tabPath, 'utf-8');
    assert.ok(tabCode.includes('key={`${checklistAtivo.id}-etapa-${etapaDef.numero}`}'), 'Key da etapa deve incluir checklistAtivo.id');
    assert.ok(tabCode.includes('`camera-input-${checklistAtivo.id}-etapa-${etapaDef.numero}`'), 'ID de input de câmera deve ser único por checklist e etapa');
    assert.ok(tabCode.includes('executarEtapaComConfirmacaoServidor'), 'UI deve aguardar validação e persistência no servidor');
    assert.ok(tabCode.includes('selectedChecklistIdRef.current'), 'UI deve validar checklist ativo contra condição de corrida');
  });
});
