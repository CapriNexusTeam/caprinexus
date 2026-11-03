import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  ETAPAS_LIMPEZA_CONFIG,
  ChecklistLimpezaLinha,
  FotoAnexo
} from '../src/components/logisticaArmazem/checklistLimpeza/types';
import { ChecklistLimpezaService } from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaService';

// Mock simples para localStorage em ambiente de teste Node.js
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

// Injeta o mock global caso não exista
if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = new LocalStorageMock();
}

describe('Checklist Operacional de Limpeza da Linha — Módulo Armazém', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('1. As 8 etapas devem estar na ordem exata e com as regras corretas de foto', () => {
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG.length, 8);

    // Etapa 1: Organização dos utensílios (Check)
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[0].numero, 1);
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[0].titulo, 'Organização dos utensílios');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[0].fotoObrigatoria, false);

    // Etapa 2: Verificação inicial da limpeza da linha (Check)
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[1].numero, 2);
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[1].titulo, 'Verificação inicial da limpeza da linha');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[1].fotoObrigatoria, false);

    // Etapa 3: Limpeza externa da moega e varrição do chão (Foto obrigatória)
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[2].numero, 3);
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[2].titulo, 'Limpeza externa da moega e varrição do chão');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[2].fotoObrigatoria, true);

    // Etapa 4: Limpeza interna da moega (Foto obrigatória)
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[3].numero, 4);
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[3].titulo, 'Limpeza interna da moega');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[3].fotoObrigatoria, true);

    // Etapa 5: Limpeza do pé do elevador (Foto obrigatória)
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[4].numero, 5);
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[4].titulo, 'Limpeza do pé do elevador');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[4].fotoObrigatoria, true);

    // Etapa 6: Limpeza da caixa com os batedores (Foto obrigatória)
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[5].numero, 6);
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[5].titulo, 'Limpeza da caixa com os batedores');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[5].fotoObrigatoria, true);

    // Etapa 7: Limpeza dos ímãs da balança/embegadeira (Foto obrigatória)
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[6].numero, 7);
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[6].titulo, 'Limpeza dos ímãs da balança/embegadeira');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[6].fotoObrigatoria, true);

    // Etapa 8: Limpeza final da linha e aprovação do Filipe
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[7].numero, 8);
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[7].titulo, 'Limpeza final da linha e aprovação do Filipe');
    assert.strictEqual(ETAPAS_LIMPEZA_CONFIG[7].tipo, 'check_aprovacao');
  });

  it('2. Criação de checklist com dados operacionais e inicialização das etapas', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Linha 01 — Rebenefício Geral',
      responsavel: 'Carlos Operador',
      dataExecucao: '2026-11-03',
      horarioInicio: '08:00'
    });

    assert.ok(chk.id.startsWith('CHK-LIMP-'));
    assert.strictEqual(chk.linha, 'Linha 01 — Rebenefício Geral');
    assert.strictEqual(chk.responsavelLimpeza, 'Carlos Operador');
    assert.strictEqual(chk.dataExecucao, '2026-11-03');
    assert.strictEqual(chk.horarioInicio, '08:00');
    assert.strictEqual(chk.status, 'EM_ANDAMENTO');
    assert.strictEqual(Object.keys(chk.etapas).length, 8);
    assert.strictEqual(chk.etapas[1].concluida, false);
    assert.strictEqual(chk.historico.length, 1);
  });

  it('3. Não permitir concluir etapas com foto obrigatória sem anexo válido', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Linha 01',
      responsavel: 'Carlos Operador'
    });

    // Tentar concluir Etapa 3 (Foto Obrigatória) sem foto
    const resSemFoto = ChecklistLimpezaService.atualizarEtapa(chk.id, 3, {
      concluida: true,
      responsavel: 'Carlos Operador'
    });

    assert.strictEqual(resSemFoto.success, false);
    assert.ok(resSemFoto.error?.includes('exige foto comprobatória'));

    // Agora anexar foto válida
    const fotoValida: FotoAnexo = {
      id: 'foto-1',
      url: 'data:image/jpeg;base64,/9j/4AAQSkZJRg...',
      nomeArquivo: 'moega_externa.jpg',
      enviadoEm: new Date().toISOString()
    };

    const resComFoto = ChecklistLimpezaService.atualizarEtapa(chk.id, 3, {
      concluida: true,
      responsavel: 'Carlos Operador',
      foto: fotoValida
    });

    assert.strictEqual(resComFoto.success, true);
    assert.strictEqual(resComFoto.checklist?.etapas[3].concluida, true);
    assert.strictEqual(resComFoto.checklist?.etapas[3].foto?.nomeArquivo, 'moega_externa.jpg');
  });

  it('4. Cálculo de progresso e detecção correta de pendências', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Linha 02',
      responsavel: 'Marcos Operador'
    });

    // Conclui etapas 1 e 2 (checks simples)
    ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true, responsavel: 'Marcos' });
    const atualizado = ChecklistLimpezaService.atualizarEtapa(chk.id, 2, { concluida: true, responsavel: 'Marcos' }).checklist!;

    const prog = ChecklistLimpezaService.calcularProgresso(atualizado);
    assert.strictEqual(prog.concluidas, 2);
    assert.strictEqual(prog.total, 8);
    assert.strictEqual(prog.porcentagem, 25);
    assert.strictEqual(prog.pendencias.length, 6);
  });

  it('5. Não permitir aprovação final enquanto houver pendências', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Linha 01',
      responsavel: 'Carlos'
    });

    // Apenas etapa 1 concluída, etapas 2 a 7 pendentes
    ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true, responsavel: 'Carlos' });

    // Filipe tenta aprovar
    const resAprovacao = ChecklistLimpezaService.avaliarPorFilipe(chk.id, {
      decisao: 'APROVADO',
      nomeAprovador: 'Filipe',
      parecer: 'Tudo limpo'
    });

    assert.strictEqual(resAprovacao.success, false);
    assert.ok(resAprovacao.error?.includes('pendências'));
    assert.strictEqual(ChecklistLimpezaService.getChecklistById(chk.id)?.status, 'EM_ANDAMENTO');
  });

  it('6. Aprovação final pelo Filipe após cumprimento de todas as etapas e fotos', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Linha 03',
      responsavel: 'Roberto'
    });

    const fotoFake: FotoAnexo = {
      id: 'f-1',
      url: 'data:image/png;base64,iVBORw0KG...',
      nomeArquivo: 'evidencia.png',
      enviadoEm: new Date().toISOString()
    };

    // Completa etapas 1 a 7 rigorosamente
    ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true, responsavel: 'Roberto' });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 2, { concluida: true, responsavel: 'Roberto' });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 3, { concluida: true, responsavel: 'Roberto', foto: fotoFake });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 4, { concluida: true, responsavel: 'Roberto', foto: fotoFake });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 5, { concluida: true, responsavel: 'Roberto', foto: fotoFake });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 6, { concluida: true, responsavel: 'Roberto', foto: fotoFake });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 7, { concluida: true, responsavel: 'Roberto', foto: fotoFake });

    // Filipe avalia e aprova
    const resAprov = ChecklistLimpezaService.avaliarPorFilipe(chk.id, {
      decisao: 'APROVADO',
      nomeAprovador: 'Filipe',
      parecer: 'Inspeção técnica concluída. Linha 03 liberada para o rebenefício.',
      horarioConclusao: '10:30'
    });

    assert.strictEqual(resAprov.success, true);
    assert.strictEqual(resAprov.checklist?.status, 'APROVADO');
    assert.strictEqual(resAprov.checklist?.horarioConclusao, '10:30');
    assert.strictEqual(resAprov.checklist?.aprovacaoFinal?.nomeAprovador, 'Filipe');
    assert.strictEqual(resAprov.checklist?.aprovacaoFinal?.decisao, 'APROVADO');
    assert.strictEqual(resAprov.checklist?.etapas[8].concluida, true);
  });

  it('7. Solicitação de correção por Filipe preserva histórico sem apagar dados', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Linha 04',
      responsavel: 'Lucas'
    });

    ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true, responsavel: 'Lucas' });

    // Filipe aponta ressalva
    const resRessalva = ChecklistLimpezaService.avaliarPorFilipe(chk.id, {
      decisao: 'SOLICITADA_CORRECAO',
      nomeAprovador: 'Filipe',
      parecer: 'Ainda há acúmulo de palha próximo à moega. Limpar novamente.'
    });

    assert.strictEqual(resRessalva.success, true);
    assert.strictEqual(resRessalva.checklist?.status, 'REPROVADO');
    assert.strictEqual(resRessalva.checklist?.aprovacaoFinal?.decisao, 'SOLICITADA_CORRECAO');
    assert.ok(resRessalva.checklist?.historico.some(h => h.acao.includes('Correção solicitada por Filipe')));
    // Etapa 1 continua concluída (histórico e dados anteriores não são apagados)
    assert.strictEqual(resRessalva.checklist?.etapas[1].concluida, true);
  });

  it('8. Verificação de integração nas views do Armazém', () => {
    const rootDir = process.cwd();
    const logisticaPath = path.join(rootDir, 'src', 'components', 'logisticaArmazem', 'LogisticaArmazemModuleView.tsx');
    const warehousePath = path.join(rootDir, 'src', 'components', 'warehouse', 'WarehouseModuleView.tsx');

    const logisticaCode = fs.readFileSync(logisticaPath, 'utf-8');
    const warehouseCode = fs.readFileSync(warehousePath, 'utf-8');

    assert.ok(logisticaCode.includes('ChecklistLimpezaLinhaTab'), 'LogisticaArmazemModuleView deve importar ChecklistLimpezaLinhaTab');
    assert.ok(logisticaCode.includes('limpeza_linha'), 'LogisticaArmazemModuleView deve ter a aba limpeza_linha');
    assert.ok(logisticaCode.includes('Limpeza da Linha'), 'LogisticaArmazemModuleView deve exibir label Limpeza da Linha');

    assert.ok(warehouseCode.includes('ChecklistLimpezaLinhaTab'), 'WarehouseModuleView deve importar ChecklistLimpezaLinhaTab');
    assert.ok(warehouseCode.includes('limpeza_linha'), 'WarehouseModuleView deve ter a subtab limpeza_linha');
    assert.ok(warehouseCode.includes('Limpeza da Linha'), 'WarehouseModuleView deve exibir label Limpeza da Linha');
  });
});
