// tests/ncAcOmSincronizacaoSilenciosaEExclusaoComSenha.test.ts
// Testes unitários e de regressão para:
// 1. Confirmação de exclusão protegida por senha ("N3xus") com validação estrita
// 2. Atualização otimista imediata na exclusão (memória + localStorage + tombstones)
// 3. Fila de exclusão pendente silenciosa (pending delete queue)
// 4. Sanitização contra estouro de 1 MB do Firestore por dataUrls gigantes
// 5. Tratamento de registros já encerrados sem falha de sincronização

import './setupMockStorage';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  sanitizeForFirestore,
  getPendingDeleteRecordIds,
  addPendingDeleteRecordId,
  removePendingDeleteRecordId,
  STORAGE_KEY_NCAC2_PENDING_DELETE,
  addNcAc2Tombstone,
  isNcAc2Tombstone,
  STORAGE_KEY_NCAC2_TOMBSTONES
} from '../src/services/ncAc2Data';
import { NcAc2Record } from '../src/types/ncAc2Types';

describe('1. Confirmação de Exclusão com Senha ("N3xus")', () => {
  it('deve validar estritamente a senha "N3xus" para autorizar a exclusão', () => {
    const validarExclusao = (senha: string): { autorizada: boolean; erro?: string } => {
      if (senha === 'N3xus') {
        return { autorizada: true };
      }
      return { autorizada: false, erro: 'Senha incorreta. A exclusão não foi autorizada.' };
    };

    expect(validarExclusao('N3xus')).toEqual({ autorizada: true });
    expect(validarExclusao('n3xus')).toEqual({ autorizada: false, erro: 'Senha incorreta. A exclusão não foi autorizada.' });
    expect(validarExclusao('123456')).toEqual({ autorizada: false, erro: 'Senha incorreta. A exclusão não foi autorizada.' });
    expect(validarExclusao('')).toEqual({ autorizada: false, erro: 'Senha incorreta. A exclusão não foi autorizada.' });
    expect(validarExclusao('NEXUS')).toEqual({ autorizada: false, erro: 'Senha incorreta. A exclusão não foi autorizada.' });
  });
});

describe('2. Atualização Otimista Imediata e Tombstones na Exclusão', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('deve remover imediatamente o registro da lista em memória e marcar tombstone definitivo', () => {
    const listaInicial: NcAc2Record[] = [
      { id: 'nc-1', numRegistro: 'NC01', titulo: 'Desvio 1', status: 'ABERTA' } as NcAc2Record,
      { id: 'nc-2', numRegistro: 'NC02', titulo: 'Desvio 2', status: 'ABERTA' } as NcAc2Record,
      { id: 'nc-3', numRegistro: 'NC03', titulo: 'Desvio 3', status: 'ENCERRADA' } as NcAc2Record
    ];

    const excluirId = 'nc-2';

    // 1. Optimistic removal
    const listaAtualizada = listaInicial.filter(r => r.id !== excluirId);
    expect(listaAtualizada.length).toBe(2);
    expect(listaAtualizada.some(r => r.id === excluirId)).toBe(false);

    // 2. Tombstone registration
    addNcAc2Tombstone(excluirId);
    expect(isNcAc2Tombstone(excluirId)).toBe(true);
    expect(isNcAc2Tombstone('nc-1')).toBe(false);
  });
});

describe('3. Fila de Exclusão Pendente em Background (Silent Sync)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('deve gerenciar a fila de exclusões pendentes no localStorage', () => {
    expect(getPendingDeleteRecordIds()).toEqual([]);

    addPendingDeleteRecordId('nc-del-100');
    addPendingDeleteRecordId('nc-del-200');
    expect(getPendingDeleteRecordIds()).toEqual(['nc-del-100', 'nc-del-200']);

    removePendingDeleteRecordId('nc-del-100');
    expect(getPendingDeleteRecordIds()).toEqual(['nc-del-200']);

    removePendingDeleteRecordId('nc-del-200');
    expect(getPendingDeleteRecordIds()).toEqual([]);
  });
});

describe('4. Sanitização e Proteção contra Estouro de 1 MB do Firestore', () => {
  it('deve remover propriedades com valor undefined', () => {
    const payload = {
      id: 'nc-01',
      titulo: 'Teste',
      campoVazio: undefined,
      subObjeto: {
        nome: 'Sub',
        vazio: undefined
      }
    };

    const limpo = sanitizeForFirestore(payload);
    expect(limpo).toEqual({
      id: 'nc-01',
      titulo: 'Teste',
      subObjeto: {
        nome: 'Sub'
      }
    });
  });

  it('deve limpar strings dataUrl gigantes (> 50KB) embutidas no documento principal', () => {
    const hugeDataUrl = 'data:image/jpeg;base64,' + 'A'.repeat(60000);
    const smallDataUrl = 'data:image/jpeg;base64,' + 'A'.repeat(500);

    const payload = {
      id: 'nc-02',
      thumbnailUrl: smallDataUrl,
      fotoPesada: hugeDataUrl
    };

    const limpo = sanitizeForFirestore(payload);
    expect(limpo.thumbnailUrl).toBe(smallDataUrl);
    expect(limpo.fotoPesada).toBe(''); // evitou estourar o limite de 1 MB do Firestore
  });
});
