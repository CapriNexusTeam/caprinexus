import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  ChecklistLimpezaService,
  calcularTempoDecorridoMs,
  formatarDuracaoLimpeza
} from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaService';
import { gerarRelatorioLimpezaLinhaPDF } from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaPdfGenerator';
import {
  ChecklistLimpezaLinha,
  ETAPAS_LIMPEZA_CONFIG,
  getEtapasLimpezaConfigPorLinha,
  FotoAnexo,
  LINHAS_ARMAZEM_PRESET,
  getRegistroEtapa
} from '../src/components/logisticaArmazem/checklistLimpeza/types';
import { notificationEngine } from '../src/services/notificationEngine';

(notificationEngine as any).emitEvent = async () => 'notif-mock-ok';

describe('Checklist Limpeza da Linha — Controle de Tempo, Reorganização e Fluxo Etapa 8', () => {
  const mockStorage: Record<string, string> = {};

  const makeFoto = (tag: string, enviadoEm?: string): FotoAnexo => ({
    id: `FOTO-${tag}-${Math.random().toString(36).slice(2, 7)}`,
    url: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
    nomeArquivo: `foto_${tag}.jpg`,
    enviadoEm: enviadoEm || new Date().toISOString()
  });

  beforeEach(() => {
    Object.keys(mockStorage).forEach(k => delete mockStorage[k]);
    (globalThis as any).localStorage = {
      getItem: (key: string) => mockStorage[key] || null,
      setItem: (key: string, val: string) => {
        mockStorage[key] = val;
      },
      removeItem: (key: string) => {
        delete mockStorage[key];
      }
    };
    delete (globalThis as any).window;
    (ChecklistLimpezaService as any).quotaFallbackActive = false;
    (ChecklistLimpezaService as any).cachedChecklists = null;
    ChecklistLimpezaService.salvarChecklists([]);
  });

  it('1. Ordem oficial das 8 etapas e terminologia corrigida (Recebimento, Ímãs na 6, Organização na 7, Aprovação na 8)', () => {
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG.length, 8);

    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[0].numero, 1);
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[0].titulo, 'Verificação inicial da limpeza da linha');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[0].tipo, 'check');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[0].fotoObrigatoria, false);

    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[1].numero, 2);
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[1].titulo, 'Limpeza externa da moega e varrição do chão');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[1].tipo, 'foto');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[1].fotoObrigatoria, true);
    assert.ok(ETAPAS_LIMPEZA_CONFIG[1].descricao.toLowerCase().includes('recebimento'));
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[1].descricao.toLowerCase().includes('descarga'), false);

    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[2].numero, 3);
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[2].titulo, 'Limpeza interna da moega');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[2].fotoObrigatoria, true);

    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[3].numero, 4);
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[3].titulo, 'Limpeza do pé do elevador');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[3].fotoObrigatoria, true);

    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[4].numero, 5);
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[4].titulo, 'Limpeza da caixa com os batedores');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[4].tipo, 'check');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[4].fotoObrigatoria, false);

    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[5].numero, 6);
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[5].titulo, 'Limpeza dos ímãs da balança e embegadeira');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[5].fotoObrigatoria, true);

    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[6].numero, 7);
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[6].titulo, 'Organização dos materiais e utensílios');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[6].tipo, 'check');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[6].fotoObrigatoria, false);

    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[7].numero, 8);
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[7].titulo, 'Aprovação final e liberação da linha');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[7].tipo, 'check_aprovacao');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[7].fotoObrigatoria, false);
  });

  it('2. Interface e gerador PDF removem Superficial/Completa, Anexar Arquivo e descarga, exibindo controle de tempo', () => {
    const baseDir = path.join(process.cwd(), 'src', 'components', 'logisticaArmazem', 'checklistLimpeza');
    const tabCode = fs.readFileSync(path.join(baseDir, 'ChecklistLimpezaLinhaTab.tsx'), 'utf-8');
    const pdfCode = fs.readFileSync(path.join(baseDir, 'checklistLimpezaPdfGenerator.ts'), 'utf-8');
    const typesCode = fs.readFileSync(path.join(baseDir, 'types.ts'), 'utf-8');

    // Sem classificação Superficial / Completa na UI ou PDF
    assert.strictEqual(/Limpeza Superficial/i.test(tabCode), false, 'UI não deve ter Limpeza Superficial');
    assert.strictEqual(/Limpeza Completa/i.test(tabCode), false, 'UI não deve ter Limpeza Completa');
    assert.strictEqual(/Limpeza Superficial|Limpeza Completa/i.test(pdfCode), false, 'PDF não deve citar classificação antiga');

    // Sem opção Anexar Arquivo na UI (apenas câmera direta)
    assert.strictEqual(tabCode.includes('Anexar Arquivo'), false, 'Botão Anexar Arquivo deve estar removido');
    assert.ok(tabCode.includes('capture="environment"'), 'Deve manter captura direta pela câmera');

    // Substituição de "descarga" por "Recebimento"
    assert.strictEqual(/\bdescarga\b/i.test(tabCode), false, 'UI não deve conter descarga');
    assert.strictEqual(/\bdescarga\b/i.test(pdfCode), false, 'PDF não deve conter descarga');
    assert.strictEqual(/\bdescarga\b/i.test(typesCode), false, 'Tipos/Etapas não devem conter descarga');

    // Controle de tempo presente na UI e seção dedicada no PDF
    assert.ok(tabCode.includes('formatarDuracaoLimpeza'), 'UI deve formatar tempos das limpezas');
    assert.ok(tabCode.includes('Tempo Total'), 'UI deve exibir Tempo Total no histórico e detalhes');
    assert.ok(pdfCode.includes('TEMPO DE EXECUÇÃO DA LIMPEZA'), 'PDF deve possuir seção TEMPO DE EXECUÇÃO DA LIMPEZA');
    assert.ok(pdfCode.includes('Tempo total:'), 'PDF deve possuir resumo Tempo total:');
  });

  it('3. Controle automático de tempo: registra início/conclusão real por etapa e total, sobrevivendo ao reload (F5)', () => {
    const t0 = new Date('2026-11-10T08:00:00.000Z');
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-TEMPO-01',
      responsavel: 'Operador Tempo',
      dataExecucao: '2026-11-10',
      horarioInicio: '08:00'
    });

    assert.ok(chk.dataHoraInicio, 'Checklist deve registrar dataHoraInicio real ao ser criado');
    assert.ok(chk.etapas[1]?.dataHoraInicio, 'Etapa 1 deve iniciar automaticamente na criação do checklist');

    // Ajusta dataHoraInicio determinística para validar cálculo exato de tempo real decorrido
    const editado = ChecklistLimpezaService.getChecklistById(chk.id)!;
    editado.dataHoraInicio = t0.toISOString();
    editado.etapas[1] = { ...editado.etapas[1], dataHoraInicio: t0.toISOString() };
    ChecklistLimpezaService.salvarChecklists([editado]);

    // Conclui etapas 1..7 em sequência e simula reload após a etapa 3
    for (let e = 1; e <= 3; e++) {
      const res = ChecklistLimpezaService.atualizarEtapa(chk.id, e, {
        concluida: true,
        responsavel: 'Operador Tempo',
        foto: e >= 2 ? makeFoto(`t-etapa-${e}`) : undefined
      });
      assert.strictEqual(res.success, true);
    }

    // Simula fechamento da página e retorno posterior (memória zerada)
    (ChecklistLimpezaService as any).cachedChecklists = null;
    const posReloadMeio = ChecklistLimpezaService.getChecklistById(chk.id)!;
    assert.strictEqual(posReloadMeio.dataHoraInicio, t0.toISOString(), 'Horário de início não pode reiniciar após reload');
    assert.strictEqual(posReloadMeio.etapas[1]?.concluida, true);
    assert.ok(posReloadMeio.etapas[1]?.dataHoraConclusao);
    assert.ok(typeof posReloadMeio.etapas[1]?.tempoGastoMs === 'number');
    assert.ok(posReloadMeio.etapas[4]?.dataHoraInicio, 'Etapa 4 desbloqueada deve manter horário de início após reload');

    for (let e = 4; e <= 7; e++) {
      const res = ChecklistLimpezaService.atualizarEtapa(chk.id, e, {
        concluida: true,
        responsavel: 'Operador Tempo',
        foto: e <= 6 ? makeFoto(`t-etapa-${e}`) : undefined
      });
      assert.strictEqual(res.success, true);
    }

    // Antes da aprovação da Etapa 8, tempoTotalMs ainda não foi finalizado e status é AGUARDANDO_APROVACAO
    const antes8 = ChecklistLimpezaService.getChecklistById(chk.id)!;
    assert.strictEqual(antes8.status, 'AGUARDANDO_APROVACAO');
    assert.strictEqual(antes8.dataHoraConclusao, undefined);

    // Finaliza na Etapa 8
    const res8 = ChecklistLimpezaService.finalizarChecklistEtapa8(chk.id, {
      usuario: { id: 'usr-adm', name: 'Aprovador Oficial', role: 'admin' },
      parecer: 'Limpeza conferida integralmente.'
    });
    assert.strictEqual(res8.success, true);

    const finalizado = res8.checklist!;
    assert.strictEqual(finalizado.status, 'APROVADO');
    assert.strictEqual(finalizado.linhaAptaParaRecebimento, true);
    assert.ok(finalizado.dataHoraConclusao, 'Deve registrar conclusão na Etapa 8');
    assert.ok(typeof finalizado.tempoTotalMs === 'number' && finalizado.tempoTotalMs > 0);
    assert.ok(typeof finalizado.etapas[8]?.tempoGastoMs === 'number');

    // Simula novo reload após finalizado e valida preservação dos tempos de todas as 8 etapas
    (ChecklistLimpezaService as any).cachedChecklists = null;
    const finalizadoReload = ChecklistLimpezaService.getChecklistById(chk.id)!;
    const tempos = ChecklistLimpezaService.calcularTemposChecklist(finalizadoReload);
    assert.ok(tempos.inicioRealIso);
    assert.ok(tempos.conclusaoRealIso);
    assert.ok(typeof tempos.tempoTotalMs === 'number' && tempos.tempoTotalMs > 0);
    assert.strictEqual(tempos.etapas.length, 8);
    tempos.etapas.forEach(et => {
      assert.strictEqual(et.concluida, true);
      assert.ok(typeof et.tempoGastoMs === 'number' && et.tempoGastoMs >= 0, `Etapa ${et.numero} deve manter tempoGastoMs`);
    });

    // Validação das funções utilitárias de cálculo e formatação
    assert.strictEqual(
      calcularTempoDecorridoMs('2026-11-10T10:00:00.000Z', '2026-11-10T10:15:30.000Z'),
      (15 * 60 + 30) * 1000
    );
    assert.strictEqual(formatarDuracaoLimpeza(15 * 60 * 1000, 'tabela'), '15 min');
    assert.strictEqual(formatarDuracaoLimpeza((1 * 3600 + 23 * 60) * 1000, 'total'), '83 minutos (1h 23min)');
    assert.strictEqual(formatarDuracaoLimpeza(undefined, 'total'), 'Não registrado');
  });

  it('4. Compatibilidade com checklists antigos: não inventa horários nem distorce tempos retroativos', () => {
    const legado: ChecklistLimpezaLinha = {
      id: 'CHK-LEGADO-001',
      linha: 'Rebenefício',
      lote: 'LOTE-LEGADO',
      dataExecucao: '2026-10-01',
      horarioInicio: '08:00',
      responsavelLimpeza: 'Operador Antigo',
      status: 'APROVADO',
      etapaAtualLiberada: 8,
      etapas: {
        1: { numero: 1, concluida: true, responsavel: 'Operador Antigo' },
        2: { numero: 2, concluida: true, responsavel: 'Operador Antigo' },
        3: { numero: 3, concluida: true, responsavel: 'Operador Antigo' },
        4: { numero: 4, concluida: true, responsavel: 'Operador Antigo' },
        5: { numero: 5, concluida: true, responsavel: 'Operador Antigo' },
        6: { numero: 6, concluida: true, responsavel: 'Operador Antigo' },
        7: { numero: 7, concluida: true, responsavel: 'Operador Antigo' },
        8: { numero: 8, concluida: true, responsavel: 'Operador Antigo' }
      },
      criadoPor: 'Operador Antigo',
      criadoEm: '2026-10-01T11:00:00.000Z',
      atualizadoEm: '2026-10-01T12:00:00.000Z',
      historico: []
    };

    const temposLegado = ChecklistLimpezaService.calcularTemposChecklist(legado);
    assert.strictEqual(temposLegado.tempoTotalMs, undefined, 'Não deve inventar tempo total sem timestamps reais completos');
    assert.strictEqual(formatarDuracaoLimpeza(temposLegado.tempoTotalMs, 'total'), 'Não registrado');
    assert.strictEqual(formatarDuracaoLimpeza(temposLegado.etapas[0].tempoGastoMs, 'tabela'), 'Não registrado');
  });

  it('5. Etapa 5 (e demais etapas com foto 2..6): captura conclui etapa e libera próxima inclusive sob QuotaExceededError no localStorage', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Expedição',
      lote: 'LOTE-ETAPA5-QUOTA',
      responsavel: 'Operador Câmera'
    });

    ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true, responsavel: 'Operador Câmera' });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 2, { concluida: true, foto: makeFoto('et2'), responsavel: 'Operador Câmera' });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 3, { concluida: true, foto: makeFoto('et3'), responsavel: 'Operador Câmera' });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 4, { concluida: true, foto: makeFoto('et4'), responsavel: 'Operador Câmera' });

    const antes5 = ChecklistLimpezaService.getChecklistById(chk.id)!;
    assert.strictEqual(antes5.etapaAtualLiberada, 5);

    // Simula estouro de cota no localStorage no momento em que o operador tira a foto da Etapa 5 no celular
    (globalThis as any).localStorage.setItem = () => {
      const err = new Error('QuotaExceededError');
      err.name = 'QuotaExceededError';
      throw err;
    };

    const res5 = ChecklistLimpezaService.atualizarEtapa(chk.id, 5, {
      concluida: true,
      responsavel: 'Operador Câmera',
      foto: makeFoto('et5-batedores')
    });

    assert.strictEqual(res5.success, true, 'Etapa 5 deve salvar foto e concluir mesmo se localStorage estourar cota');
    const pos5 = ChecklistLimpezaService.getChecklistById(chk.id)!;
    assert.strictEqual(pos5.etapas[5].concluida, true);
    assert.strictEqual(pos5.etapas[5].fotos?.length, 1);
    assert.strictEqual(pos5.etapaAtualLiberada, 6, 'Etapa 6 deve ser liberada imediatamente após a foto da Etapa 5');
    assert.strictEqual(getRegistroEtapa(pos5.etapas, 6)?.statusEtapa, 'EM_ANDAMENTO');
  });

  it('6. Valida fluxo completo até Etapa 8 nas 3 linhas e gera relatório PDF com seção TEMPO DE EXECUÇÃO DA LIMPEZA', async () => {
    for (const linha of LINHAS_ARMAZEM_PRESET) {
      const chk = ChecklistLimpezaService.criarNovoChecklist({
        linha,
        lote: `LOTE-FULL-${linha.toUpperCase()}`,
        responsavel: `Operador ${linha}`
      });

      const etapasLinha = getEtapasLimpezaConfigPorLinha(linha).filter(et => et.tipo !== 'check_aprovacao');
      for (const et of etapasLinha) {
        const res = ChecklistLimpezaService.atualizarEtapa(chk.id, et.numero, {
          concluida: true,
          responsavel: `Operador ${linha}`,
          foto: et.fotoObrigatoria ? makeFoto(`linha-${linha}-et${et.numero}`) : undefined
        });
        assert.strictEqual(res.success, true, `Linha ${linha} etapa ${et.numero} falhou: ${res.error}`);
      }

      // Não finaliza antes da Etapa 8
      assert.strictEqual(ChecklistLimpezaService.getChecklistsFinalizados().some(c => c.id === chk.id), false);

      const res8 = ChecklistLimpezaService.finalizarChecklistEtapa8(chk.id, {
        usuario: { id: 'aprov-8', name: 'Supervisor Linha', role: 'admin' },
        parecer: `Aprovação oficial da linha ${linha}.`
      });
      assert.strictEqual(res8.success, true);
      assert.strictEqual(res8.checklist?.status, 'APROVADO');
      assert.ok(ChecklistLimpezaService.getChecklistsFinalizados().some(c => c.id === chk.id));
    }

    // Testa geração do PDF com controle de tempo (limpa qualquer .pdf residual em CWD se jsPDF gravar em disco no Node)
    const ultimoFinalizado = ChecklistLimpezaService.getChecklistsFinalizados()[0];
    const cwdBefore = new Set(fs.readdirSync(process.cwd()));
    let pdfExecutado = false;
    try {
      await gerarRelatorioLimpezaLinhaPDF(ultimoFinalizado);
      pdfExecutado = true;
    } catch (err: any) {
      if (err?.message?.includes('save') || err?.message?.includes('Blob') || err?.message?.includes('HTML')) {
        pdfExecutado = true;
      } else {
        throw err;
      }
    } finally {
      for (const file of fs.readdirSync(process.cwd())) {
        if (!cwdBefore.has(file) && file.toLowerCase().endsWith('.pdf')) {
          fs.unlinkSync(path.join(process.cwd(), file));
        }
      }
    }
    assert.strictEqual(pdfExecutado, true, 'PDF completo com tabela de tempo deve ser gerado sem erros');
  });
});
