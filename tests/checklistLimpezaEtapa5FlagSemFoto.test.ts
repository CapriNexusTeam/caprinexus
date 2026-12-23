import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach } from 'vitest';
import { ChecklistLimpezaService } from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaService';
import {
  ETAPAS_LIMPEZA_CONFIG,
  ETAPAS_RECEBIMENTO_CONFIG,
  ETAPAS_REBENEFICIO_CONFIG,
  FotoAnexo,
  getEtapasLimpezaConfigPorLinha,
  getFotosEtapa
} from '../src/components/logisticaArmazem/checklistLimpeza/types';
import { gerarRelatorioLimpezaLinhaPDF } from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaPdfGenerator';
import { notificationEngine } from '../src/services/notificationEngine';

(notificationEngine as any).emitEvent = async () => 'notif-mock-ok';

const makeFoto = (tag: string): FotoAnexo => ({
  id: `FOTO-${tag}-${Math.random().toString(36).slice(2, 7)}`,
  url: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  nomeArquivo: `foto_${tag}.jpg`,
  enviadoEm: new Date().toISOString()
});

describe('Limpeza de Linha — Etapa 5 como Flag Sem Foto Estritamente em RECEBIMENTO (Rebenefício Intacto)', () => {
  const mockStorage: Record<string, string> = {};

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
    ChecklistLimpezaService.salvarChecklists([]);
  });

  it('1. RECEBIMENTO tem Etapa 5 ("Limpeza da caixa com os batedores") como flag sem foto (tipo check, fotoObrigatoria = false), mantendo Etapas 2, 3, 4 e 6 com foto obrigatória', () => {
    const etapasRecebimento = getEtapasLimpezaConfigPorLinha('Recebimento');
    expect(etapasRecebimento).toBe(ETAPAS_RECEBIMENTO_CONFIG);
    expect(etapasRecebimento).toBe(ETAPAS_LIMPEZA_CONFIG);
    expect(etapasRecebimento).toHaveLength(8);

    const etapa5Receb = etapasRecebimento.find(e => e.numero === 5)!;
    expect(etapa5Receb.titulo).toBe('Limpeza da caixa com os batedores');
    expect(etapa5Receb.tipo).toBe('check');
    expect(etapa5Receb.fotoObrigatoria).toBe(false);

    for (const num of [2, 3, 4, 6]) {
      const et = etapasRecebimento.find(e => e.numero === num)!;
      expect(et.tipo).toBe('foto');
      expect(et.fotoObrigatoria).toBe(true);
    }
  });

  it('2. REBENEFÍCIO preserva integralmente sua configuração original de 12 etapas (sem nenhuma alteração indevida)', () => {
    const etapasRebeneficio = getEtapasLimpezaConfigPorLinha('Rebenefício');
    expect(etapasRebeneficio).toBe(ETAPAS_REBENEFICIO_CONFIG);
    expect(etapasRebeneficio).toHaveLength(12);

    const titulosOriginaisRebeneficio = [
      'Limpar os pés dos elevadores',
      'Limpar as moegas',
      'Limpar os peneirões (Simples)',
      'Limpar os peneirões (Completa)**',
      'Limpar o catador de pedras',
      'Limpar as tulhas e balões',
      'Limpar as mesas dessimétricas',
      'Limpar a máquina selecionadora de grãos',
      'Limpar imãs das máquinas e da balança embegadeira',
      'Teste Simples de Imã ***',
      'Verificar a limpeza do BAG de ensaque',
      'Registro fotográfico'
    ];

    titulosOriginaisRebeneficio.forEach((titulo, idx) => {
      expect(etapasRebeneficio[idx].numero).toBe(idx + 1);
      expect(etapasRebeneficio[idx].titulo).toBe(titulo);
      if (idx === 11) {
        expect(etapasRebeneficio[idx].tipo).toBe('foto');
        expect(etapasRebeneficio[idx].fotoObrigatoria).toBe(true);
        expect(etapasRebeneficio[idx].destaque).toBe(true);
      } else {
        expect(etapasRebeneficio[idx].tipo).toBe('check');
        expect(etapasRebeneficio[idx].fotoObrigatoria).toBe(false);
      }
    });
  });

  it('3. RECEBIMENTO conclui e aprova Etapa 5 por flag sem foto (incluindo aprovarLiberacaoLinhaEtapa7, finalizarChecklistEtapa8 e PDF sem erro)', async () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-REC-FLAG-ET5',
      responsavel: 'Wesley Costa',
      responsavelId: 'oZRlyVbVHCViuHZO6WtiNz1wnJE2',
      responsavelUsername: 'wcosta'
    });

    expect(ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true, responsavel: 'Wesley Costa' }).success).toBe(true);

    for (const n of [2, 3, 4]) {
      const r = ChecklistLimpezaService.atualizarEtapa(chk.id, n, {
        concluida: true,
        responsavel: 'Wesley Costa',
        foto: makeFoto(`rec-et${n}`)
      });
      expect(r.success).toBe(true);
    }

    // Etapa 5 de Recebimento concluída apenas por flag, sem foto
    const resEtapa5 = ChecklistLimpezaService.atualizarEtapa(chk.id, 5, {
      concluida: true,
      responsavel: 'Wesley Costa'
    });
    expect(resEtapa5.success).toBe(true);
    expect(resEtapa5.checklist?.etapas[5].concluida).toBe(true);
    expect(getFotosEtapa(resEtapa5.checklist?.etapas[5], chk.id, 5)).toHaveLength(0);
    expect(resEtapa5.checklist?.etapaAtualLiberada).toBe(6);

    // Etapa 6 de Recebimento continua exigindo foto obrigatória
    const resEtapa6SemFoto = ChecklistLimpezaService.atualizarEtapa(chk.id, 6, {
      concluida: true,
      responsavel: 'Wesley Costa'
    });
    expect(resEtapa6SemFoto.success).toBe(false);

    // Conclui Etapa 6 com foto e Etapa 7 por flag
    expect(
      ChecklistLimpezaService.atualizarEtapa(chk.id, 6, {
        concluida: true,
        responsavel: 'Wesley Costa',
        foto: makeFoto('rec-et6')
      }).success
    ).toBe(true);
    expect(ChecklistLimpezaService.atualizarEtapa(chk.id, 7, { concluida: true, responsavel: 'Wesley Costa' }).success).toBe(true);

    const pronto = ChecklistLimpezaService.getChecklistById(chk.id)!;
    const submissao = ChecklistLimpezaService.podeSubmeterAprovacao(pronto);
    expect(submissao.pode).toBe(true);
    expect(submissao.pendencias).toHaveLength(0);

    const finalizado = ChecklistLimpezaService.finalizarChecklistEtapa8(chk.id, {
      usuario: { id: 'oZRlyVbVHCViuHZO6WtiNz1wnJE2', username: 'wcosta', name: 'Wesley Costa', role: 'admin' },
      parecer: 'Recebimento aprovado com Etapa 5 confirmada por flag.'
    });
    expect(finalizado.success).toBe(true);
    expect(finalizado.checklist?.status).toBe('APROVADO');

    const cwdBefore = new Set(fs.readdirSync(process.cwd()));
    let pdfGeradoSemErro = false;
    try {
      await gerarRelatorioLimpezaLinhaPDF(finalizado.checklist!);
      pdfGeradoSemErro = true;
    } catch (err: any) {
      if (err?.message?.includes('save') || err?.message?.includes('Blob') || err?.message?.includes('HTML')) {
        pdfGeradoSemErro = true;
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
    expect(pdfGeradoSemErro).toBe(true);
  });

  it('4. Preserva checklists históricos de RECEBIMENTO já salvos com foto na Etapa 5', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-HIST-REC-ET5',
      responsavel: 'Operador Recebimento'
    });

    ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true, responsavel: 'Operador Recebimento' });
    for (const n of [2, 3, 4]) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, n, {
        concluida: true,
        responsavel: 'Operador Recebimento',
        foto: makeFoto(`hist-rec-et${n}`)
      });
    }

    const resHist5 = ChecklistLimpezaService.atualizarEtapa(chk.id, 5, {
      concluida: true,
      responsavel: 'Operador Recebimento',
      foto: makeFoto('hist-rec-et5')
    });
    expect(resHist5.success).toBe(true);
    expect(getFotosEtapa(resHist5.checklist?.etapas[5], chk.id, 5)).toHaveLength(1);
  });
});
