import { describe, it, expect, beforeEach } from 'vitest';

if (typeof globalThis.localStorage === 'undefined') {
  let store: Record<string, string> = {};
  globalThis.localStorage = {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => { store[key] = String(value); },
    removeItem: (key: string) => { delete store[key]; },
    clear: () => { store = {}; },
    key: (index: number) => Object.keys(store)[index] || null,
    get length() { return Object.keys(store).length; }
  } as any;
}

import {
  STORAGE_KEY_NCAC2_CADASTROS_REVISION,
  CURRENT_NCAC2_CADASTROS_REVISION,
  STORAGE_KEY_NCAC2_SETORES,
  STORAGE_KEY_NCAC2_LOCAIS,
  STORAGE_KEY_NCAC2_ORIGENS,
  STORAGE_KEY_NCAC2_DISPOSICOES,
  STORAGE_KEY_NCAC2_TIPOS_FALHA,
  INITIAL_NCAC2_SETORES,
  INITIAL_NCAC2_LOCAIS,
  INITIAL_NCAC2_ORIGENS,
  INITIAL_NCAC2_DISPOSICOES,
  INITIAL_NCAC2_TIPOS_FALHA,
  checkAndSanitizeLocalCadastrosRevision,
  loadStoredNcAc2Setores,
  loadStoredNcAc2Locais,
  loadStoredNcAc2Origens,
  loadStoredNcAc2Disposicoes,
  loadStoredNcAc2TiposFalha,
  adicionarSetorSeInedito,
  adicionarLocalSeInedito,
  normalizeCadastralText
} from '../src/services/ncAc2Data';
import { NCAC2_SETORES_HOMOLOGADOS } from '../src/types/ncAc2Types';

describe('NC/AC E OM — Source of Truth Canônica e Higienização de Cadastros', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('1. Dataset Canônico Homologado', () => {
    it('retorna exatamente 15 setores homologados com IDs canônicos', () => {
      const setores = loadStoredNcAc2Setores();
      expect(setores.length).toBe(15);
      expect(setores.map(s => s.nome)).toEqual(NCAC2_SETORES_HOMOLOGADOS);
      expect(setores[0].id).toBe('setor-1-producao');
      expect(setores[1].id).toBe('setor-2-rebeneficio');
      expect(setores[2].id).toBe('setor-3-armazem');
      expect(setores[8].id).toBe('setor-9-logistica-e-expedicao');
      expect(setores[14].id).toBe('setor-15-diretoria-e-gestao');
    });

    it('retorna exatamente 10 locais homologados', () => {
      const locais = loadStoredNcAc2Locais();
      expect(locais.length).toBe(10);
      expect(locais[0].id).toBe('local-1');
      expect(locais[0].nome).toBe('Moega de Recepção');
      expect(locais[9].id).toBe('local-10');
      expect(locais[9].nome).toBe('Pátio Externo e Manobras');
    });

    it('retorna exatamente 10 origens homologadas', () => {
      const origens = loadStoredNcAc2Origens();
      expect(origens.length).toBe(10);
      expect(origens[0].id).toBe('orig-1');
      expect(origens[0].nome).toBe('Interno');
      expect(origens[9].id).toBe('orig-10');
      expect(origens[9].nome).toBe('Empresa/Parceiro');
    });

    it('retorna exatamente 8 disposições homologadas com Não aplicável', () => {
      const disposicoes = loadStoredNcAc2Disposicoes();
      expect(disposicoes.length).toBe(8);
      expect(disposicoes[0].nome).toBe('Não aplicável');
      expect(disposicoes.some(d => d.nome === 'Retrabalho')).toBe(true);
      expect(disposicoes.some(d => d.nome === 'Refugo / Descarte')).toBe(true);
    });

    it('retorna exatamente 6 tipos de falha homologados', () => {
      const falhas = loadStoredNcAc2TiposFalha();
      expect(falhas.length).toBe(6);
      expect(falhas[0].id).toBe('tf-1');
      expect(falhas[0].nome).toBe('Mecânica');
      expect(falhas[5].id).toBe('tf-6');
      expect(falhas[5].nome).toBe('Instrumentação / Sensor');
    });
  });

  describe('2. Higienização de Cache Legado / Causa Raiz dos 29 Setores', () => {
    it('elimina itens legados/poluídos (ex: AAA, BBBB) quando revisão local for anterior', () => {
      // Simula o cenário real de divergência onde o localStorage continha 14 itens antigos
      const dirtyLegacySetores = [
        { id: 'old-1', nome: 'AAA', ativo: true },
        { id: 'old-2', nome: 'BBBB', ativo: true },
        { id: 'old-3', nome: 'Moega', ativo: true },
        { id: 'old-4', nome: 'Classificação', ativo: true },
        ...INITIAL_NCAC2_SETORES
      ];
      localStorage.setItem('talos_ncac2_setores_v1', JSON.stringify(dirtyLegacySetores));
      localStorage.setItem(STORAGE_KEY_NCAC2_SETORES, JSON.stringify(dirtyLegacySetores));
      // Sem revisão ou com revisão legada
      localStorage.removeItem(STORAGE_KEY_NCAC2_CADASTROS_REVISION);

      // Ao consultar, a higienização canônica é acionada
      const limpo = loadStoredNcAc2Setores();
      expect(limpo.length).toBe(15);
      expect(limpo.some(s => s.nome === 'AAA')).toBe(false);
      expect(limpo.some(s => s.nome === 'BBBB')).toBe(false);
      expect(localStorage.getItem(STORAGE_KEY_NCAC2_CADASTROS_REVISION)).toBe(String(CURRENT_NCAC2_CADASTROS_REVISION));
    });

    it('preserva cadastros legítimos pós-revisão canônica', () => {
      checkAndSanitizeLocalCadastrosRevision();
      const novo = adicionarSetorSeInedito('Novo Setor Operacional Teste', 'Admin');
      expect(novo).not.toBeNull();
      expect(novo?.nome).toBe('Novo Setor Operacional Teste');

      const todos = loadStoredNcAc2Setores();
      expect(todos.length).toBe(16);
      expect(todos.some(s => s.nome === 'Novo Setor Operacional Teste')).toBe(true);
    });
  });
});

