import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  ChecklistLimpezaService
} from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaService';
import { notificationEngine } from '../src/services/notificationEngine';
import { FotoAnexo, getFotosEtapa, getRegistroEtapa } from '../src/components/logisticaArmazem/checklistLimpeza/types';

// Stub do NotificationEngine
(notificationEngine as any).emitEvent = async (params: any) => {
  return 'notif-mock-' + (params.deduplicationKey || 'default');
};

// Mock para localStorage em ambiente Node.js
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

describe('Checklist Limpeza da Linha — Correção de Bug na Etapa 4', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  it('1. Deve anexar foto na Etapa 4 via anexarFotoEtapa sem forçar conclusão prematura e exibir na lista/miniatura', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      responsavel: 'Operador Teste'
    });

    const foto = mockFoto('moega-limpa-camera');
    const resAnexo = ChecklistLimpezaService.anexarFotoEtapa(chk.id, 4, foto, {
      id: 'u-1',
      name: 'Operador Teste',
      username: 'op.teste'
    });

    assert.strictEqual(resAnexo.success, true);
    const chkAtualizado = resAnexo.checklist;
    assert.ok(chkAtualizado, 'Checklist retornado deve existir');

    const reg4 = getRegistroEtapa(chkAtualizado?.etapas, 4);
    assert.ok(reg4, 'Registro da etapa 4 deve existir');
    assert.strictEqual(reg4?.concluida, false, 'Etapa 4 NÃO deve ser concluída apenas ao anexar a foto');
    
    const fotos = getFotosEtapa(reg4);
    assert.strictEqual(fotos.length, 1, 'Foto deve estar presente na lista de fotos da etapa 4');
    assert.strictEqual(fotos[0].nomeArquivo, 'moega-limpa-camera.jpg');
    assert.strictEqual(chkAtualizado?.etapaAtualLiberada, 1, 'Etapa liberada deve permanecer a inicial antes de concluir etapas anteriores');
  });

  it('2. Não deve permitir concluir a Etapa 4 sem foto ou justificativa/observação', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      responsavel: 'Operador Teste'
    });

    // Conclui 1, 2 e 3
    ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true, responsavel: 'Op 1' });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 2, { concluida: true, responsavel: 'Op 2', foto: mockFoto('etapa2') });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 3, { concluida: true, responsavel: 'Op 3', foto: mockFoto('etapa3') });

    // Tenta concluir etapa 4 sem foto e sem observacao
    const res = ChecklistLimpezaService.atualizarEtapa(chk.id, 4, {
      concluida: true,
      responsavel: 'Operador Teste'
    });

    assert.strictEqual(res.success, false, 'Conclusão sem foto ou justificativa deve falhar');
    assert.ok(
      res.error?.includes('Limpeza do pé do elevador exige foto comprobatória'),
      `Mensagem de erro esperada: ${res.error}`
    );
  });

  it('3. Deve permitir concluir Etapa 4 quando a foto foi previamente anexada via anexarFotoEtapa (fluxo da câmera/UI)', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      responsavel: 'Operador Teste'
    });

    // Conclui 1, 2 e 3
    ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true, responsavel: 'Op 1' });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 2, { concluida: true, responsavel: 'Op 2', foto: mockFoto('etapa2') });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 3, { concluida: true, responsavel: 'Op 3', foto: mockFoto('etapa3') });

    // Anexa foto na etapa 4 (simulando upload ou captura pela câmera na UI)
    const foto = mockFoto('evidencia-moega-camera');
    ChecklistLimpezaService.anexarFotoEtapa(chk.id, 4, foto, {
      id: 'u-1',
      name: 'Operador Teste',
      username: 'op.teste'
    });

    // Usuário clica no botão "Confirmar e Concluir Etapa 4" (sem reenviar foto no payload, pois já anexou)
    const res = ChecklistLimpezaService.atualizarEtapa(chk.id, 4, {
      concluida: true,
      responsavel: 'Operador Teste',
      observacoes: 'Limpeza do pé do elevador inspecionada e aprovada'
    });

    assert.strictEqual(res.success, true, `Conclusão deve ter sucesso. Erro: ${res.error}`);
    const chkConcluido = res.checklist;
    assert.ok(chkConcluido);

    const reg4 = getRegistroEtapa(chkConcluido?.etapas, 4);
    assert.strictEqual(reg4?.concluida, true, 'Etapa 4 deve estar concluída');
    assert.strictEqual(chkConcluido?.etapaAtualLiberada, 5, 'Etapa 5 deve ser liberada imediatamente');

    // Valida que a foto permaneceu vinculada
    const fotos = getFotosEtapa(reg4);
    assert.strictEqual(fotos.length, 1);
    assert.strictEqual(fotos[0].nomeArquivo, 'evidencia-moega-camera.jpg');
  });

  it('4. Deve permitir concluir Etapa 4 enviando foto diretamente no payload de atualizarEtapa e liberar Etapa 5', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      responsavel: 'Operador Teste'
    });

    // Conclui 1, 2 e 3
    ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true, responsavel: 'Op 1' });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 2, { concluida: true, responsavel: 'Op 2', foto: mockFoto('etapa2') });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 3, { concluida: true, responsavel: 'Op 3', foto: mockFoto('etapa3') });

    const foto = mockFoto('evidencia-moega-direta');
    const res = ChecklistLimpezaService.atualizarEtapa(chk.id, 4, {
      concluida: true,
      responsavel: 'Operador Teste',
      foto
    });

    assert.strictEqual(res.success, true, `Erro: ${res.error}`);
    const chkConcluido = res.checklist;
    assert.ok(chkConcluido);

    const reg4 = getRegistroEtapa(chkConcluido?.etapas, 4);
    assert.strictEqual(reg4?.concluida, true);
    assert.strictEqual(chkConcluido?.etapaAtualLiberada, 5, 'Etapa 5 liberada');
    assert.strictEqual(getFotosEtapa(reg4).length, 1);
  });

  it('5. Persistência e recarregamento: Etapa 4 concluída e foto devem persistir após recarregamento do storage', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      responsavel: 'Operador Teste'
    });

    ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true, responsavel: 'Op 1' });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 2, { concluida: true, responsavel: 'Op 2', foto: mockFoto('etapa2') });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 3, { concluida: true, responsavel: 'Op 3', foto: mockFoto('etapa3') });

    const foto = mockFoto('foto-moega-persistente');
    ChecklistLimpezaService.anexarFotoEtapa(chk.id, 4, foto, {
      id: 'u-1',
      name: 'Operador Teste',
      username: 'op.teste'
    });
    const res = ChecklistLimpezaService.atualizarEtapa(chk.id, 4, {
      concluida: true,
      responsavel: 'Operador Teste'
    });
    assert.strictEqual(res.success, true);

    // Recarrega todos os checklists do storage (simula F5 / nova sessão)
    const listas = ChecklistLimpezaService.getChecklists();
    const chkRecarregado = listas.find(c => c.id === chk.id);

    assert.ok(chkRecarregado, 'Checklist deve existir no storage');
    assert.strictEqual(chkRecarregado?.etapaAtualLiberada, 5, 'Etapa liberada deve permanecer 5');

    const reg4 = getRegistroEtapa(chkRecarregado?.etapas, 4);
    assert.strictEqual(reg4?.concluida, true, 'Etapa 4 deve permanecer concluída');
    assert.strictEqual(getFotosEtapa(reg4).length, 1, 'Foto deve permanecer salva');
  });

  it('6. Bloqueio sequencial: não deve permitir concluir Etapa 4 se Etapa 3 não foi concluída', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      responsavel: 'Operador Teste'
    });

    ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true, responsavel: 'Op 1' });
    // Etapa 2 concluída, mas etapa 3 NÃO
    ChecklistLimpezaService.atualizarEtapa(chk.id, 2, { concluida: true, responsavel: 'Op 2', foto: mockFoto('etapa2') });

    const res = ChecklistLimpezaService.atualizarEtapa(chk.id, 4, {
      concluida: true,
      responsavel: 'Operador Teste',
      foto: mockFoto('foto-moega')
    });

    assert.strictEqual(res.success, false, 'Não deve permitir concluir Etapa 4 sem Etapa 3 concluída');
    assert.ok(
      res.error?.includes('Etapa 3') && res.error?.includes('precisa ser concluída'),
      `Mensagem esperada sobre bloqueio: ${res.error}`
    );
  });
});
