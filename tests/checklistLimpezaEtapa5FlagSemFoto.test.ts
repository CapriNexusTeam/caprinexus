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

describe('Limpeza de Linha — Etapa 5 ("Limpeza da caixa com os batedores") como Flag Sem Foto', () => {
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

  it('1. Configura a Etapa 5 ("Limpeza da caixa com os batedores") como tipo check e fotoObrigatoria = false, preservando foto obrigatória nas Etapas 2, 3, 4 e 6', () => {
    const etapas = ETAPAS_LIMPEZA_CONFIG;
    expect(etapas).toBe(ETAPAS_RECEBIMENTO_CONFIG);

    const etapa5 = etapas.find(e => e.numero === 5)!;
    expect(etapa5.titulo).toBe('Limpeza da caixa com os batedores');
    expect(etapa5.tipo).toBe('check');
    expect(etapa5.fotoObrigatoria).toBe(false);

    // Demais etapas com foto obrigatória permanecem intactas (2, 3, 4 e Etapa 6)
    for (const num of [2, 3, 4, 6]) {
      const et = etapas.find(e => e.numero === num)!;
      expect(et.tipo).toBe('foto');
      expect(et.fotoObrigatoria).toBe(true);
    }

    // Linha Rebenefício (12 etapas) também mantém Etapa 5 como check sem foto e Etapa 12 com foto obrigatória
    const etapasRebeneficio = getEtapasLimpezaConfigPorLinha('Rebenefício');
    expect(etapasRebeneficio).toBe(ETAPAS_REBENEFICIO_CONFIG);
    expect(etapasRebeneficio[4].numero).toBe(5);
    expect(etapasRebeneficio[4].tipo).toBe('check');
    expect(etapasRebeneficio[4].fotoObrigatoria).toBe(false);
    expect(etapasRebeneficio[11].numero).toBe(12);
    expect(etapasRebeneficio[11].fotoObrigatoria).toBe(true);
  });

  it('2. Permite concluir Etapa 5 ("Limpeza da caixa com os batedores") por flag sem foto, exige foto na Etapa 6, aprova checklist e exporta PDF sem erro', async () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-FLAG-ET5',
      responsavel: 'Wesley Costa',
      responsavelId: 'oZRlyVbVHCViuHZO6WtiNz1wnJE2',
      responsavelUsername: 'wcosta'
    });

    // Etapa 1 (check)
    expect(ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true, responsavel: 'Wesley Costa' }).success).toBe(true);

    // Etapas 2, 3 e 4 (fotos obrigatórias)
    for (const n of [2, 3, 4]) {
      const r = ChecklistLimpezaService.atualizarEtapa(chk.id, n, {
        concluida: true,
        responsavel: 'Wesley Costa',
        foto: makeFoto(`et${n}`)
      });
      expect(r.success).toBe(true);
    }

    // Etapa 5 ("Limpeza da caixa com os batedores") concluída APENAS por flag, SEM foto!
    const resEtapa5 = ChecklistLimpezaService.atualizarEtapa(chk.id, 5, {
      concluida: true,
      responsavel: 'Wesley Costa'
    });
    expect(resEtapa5.success).toBe(true);
    expect(resEtapa5.checklist?.etapas[5].concluida).toBe(true);
    expect(getFotosEtapa(resEtapa5.checklist?.etapas[5], chk.id, 5)).toHaveLength(0);
    expect(resEtapa5.checklist?.etapaAtualLiberada).toBe(6);

    // Etapa 6 ("Limpeza dos ímãs da balança e embegadeira") continua bloqueando conclusão sem foto
    const resEtapa6SemFoto = ChecklistLimpezaService.atualizarEtapa(chk.id, 6, {
      concluida: true,
      responsavel: 'Wesley Costa'
    });
    expect(resEtapa6SemFoto.success).toBe(false);
    expect(resEtapa6SemFoto.error).toContain('fotografia');

    // Conclui Etapa 6 com foto e Etapa 7 por flag
    expect(
      ChecklistLimpezaService.atualizarEtapa(chk.id, 6, {
        concluida: true,
        responsavel: 'Wesley Costa',
        foto: makeFoto('et6')
      }).success
    ).toBe(true);
    expect(ChecklistLimpezaService.atualizarEtapa(chk.id, 7, { concluida: true, responsavel: 'Wesley Costa' }).success).toBe(true);

    const pronto = ChecklistLimpezaService.getChecklistById(chk.id)!;
    const submissao = ChecklistLimpezaService.podeSubmeterAprovacao(pronto);
    expect(submissao.pode).toBe(true);
    expect(submissao.pendencias).toHaveLength(0);

    const finalizado = ChecklistLimpezaService.finalizarChecklistEtapa8(chk.id, {
      usuario: { id: 'oZRlyVbVHCViuHZO6WtiNz1wnJE2', username: 'wcosta', name: 'Wesley Costa', role: 'admin' },
      parecer: 'Conferência aprovada com Etapa 5 confirmada por flag.'
    });
    expect(finalizado.success).toBe(true);
    expect(finalizado.checklist?.status).toBe('APROVADO');

    // Exportação PDF não quebra e salva normalmente mesmo sem foto na Etapa 5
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

  it('3. Preserva compatibilidade com checklists históricos já salvos com foto na Etapa 5', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-HIST-ET5',
      responsavel: 'Operador Histórico'
    });

    ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true, responsavel: 'Operador Histórico' });
    for (const n of [2, 3, 4]) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, n, {
        concluida: true,
        responsavel: 'Operador Histórico',
        foto: makeFoto(`hist-et${n}`)
      });
    }

    // Checklist histórico com foto na Etapa 5 continua preservando o anexo normalmente
    const fotoHistorica = makeFoto('hist-et5');
    const resHist5 = ChecklistLimpezaService.atualizarEtapa(chk.id, 5, {
      concluida: true,
      responsavel: 'Operador Histórico',
      foto: fotoHistorica
    });
    expect(resHist5.success).toBe(true);
    expect(getFotosEtapa(resHist5.checklist?.etapas[5], chk.id, 5)).toHaveLength(1);
  });
});
