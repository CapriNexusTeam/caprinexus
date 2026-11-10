import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';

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
  loadStoredNcAc2Setores,
  saveStoredNcAc2Setores,
  loadStoredNcAc2Locais,
  saveStoredNcAc2Locais,
  loadStoredNcAc2Origens,
  saveStoredNcAc2Origens,
  loadStoredNcAc2Disposicoes,
  saveStoredNcAc2Disposicoes,
  loadStoredNcAc2TiposFalha,
  saveStoredNcAc2TiposFalha,
  checkAndSanitizeLocalCadastrosRevision
} from '../src/services/ncAc2Data';

describe('NC/AC E OM — Persistência Definitiva de Exclusão de Cadastros', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe('1. Preservação de Exclusão Parcial (Cenário do Usuário: 15 -> 1 setor)', () => {
    it('mantém apenas 1 setor quando o usuário exclui os outros 14 e nunca ressuscita os 15', () => {
      // 1. Inicializa o baseline
      const inicial = loadStoredNcAc2Setores();
      expect(inicial.length).toBe(15);

      // 2. Simula o usuário excluindo 14 setores, deixando apenas "Segurança do Trabalho"
      const setorRestante = [
        {
          id: 'setor-custom-seguranca',
          nome: 'Segurança do Trabalho' as any,
          ativo: true,
          criadoEm: '2026-11-10'
        }
      ];
      saveStoredNcAc2Setores(setorRestante, false);

      // 3. Recarrega os dados como em um refresh ou reabertura do módulo
      const recarregado = loadStoredNcAc2Setores();
      expect(recarregado.length).toBe(1);
      expect(recarregado[0].nome).toBe('Segurança do Trabalho');
      expect(recarregado.some(s => s.nome === 'Armazém')).toBe(false);
      expect(recarregado.some(s => s.nome === 'Administrativo e TI')).toBe(false);
    });
  });

  describe('2. Preservação de Exclusão Total (Lista Vazia [] nunca deve voltar aos defaults)', () => {
    it('preserva lista vazia [] de setores', () => {
      // Inicializa
      loadStoredNcAc2Setores();
      // Usuário exclui todos
      saveStoredNcAc2Setores([], false);

      const setores = loadStoredNcAc2Setores();
      expect(setores).toEqual([]);
      expect(setores.length).toBe(0);
    });

    it('preserva lista vazia [] de locais', () => {
      loadStoredNcAc2Locais();
      saveStoredNcAc2Locais([], false);

      const locais = loadStoredNcAc2Locais();
      expect(locais).toEqual([]);
      expect(locais.length).toBe(0);
    });

    it('preserva lista vazia [] de origens', () => {
      loadStoredNcAc2Origens();
      saveStoredNcAc2Origens([], false);

      const origens = loadStoredNcAc2Origens();
      expect(origens).toEqual([]);
      expect(origens.length).toBe(0);
    });

    it('preserva lista vazia [] de disposições (sem forçar "Não aplicável")', () => {
      loadStoredNcAc2Disposicoes();
      saveStoredNcAc2Disposicoes([], false);

      const disp = loadStoredNcAc2Disposicoes();
      expect(disp).toEqual([]);
      expect(disp.length).toBe(0);
    });

    it('preserva lista vazia [] de tipos de falha', () => {
      loadStoredNcAc2TiposFalha();
      saveStoredNcAc2TiposFalha([], false);

      const tf = loadStoredNcAc2TiposFalha();
      expect(tf).toEqual([]);
      expect(tf.length).toBe(0);
    });
  });

  describe('3. Governança de Código em Componentes (Auditoria Estática)', () => {
    it('NcAc2CadastrosTab.tsx contém handleClearAll e botão de exclusão em massa no cabeçalho', () => {
      const filePath = path.resolve(__dirname, '../src/components/nc_ac2/tabs/NcAc2CadastrosTab.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');

      expect(content).toContain('handleClearAll');
      expect(content).toContain('Excluir todos os');
      expect(content).toContain('setSetores');
      expect(content).toContain('saveStoredNcAc2Setores');
    });

    it('NcAc2NovaOcorrenciaModal.tsx não re-injeta NCAC2_SETORES_HOMOLOGADOS nos setores disponíveis', () => {
      const filePath = path.resolve(__dirname, '../src/components/nc_ac2/components/NcAc2NovaOcorrenciaModal.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');

      // Verifica que não há loop forçando NCAC2_SETORES_HOMOLOGADOS na lista disponível
      expect(content).not.toMatch(/NCAC2_SETORES_HOMOLOGADOS\.forEach\([^)]*setoresDisponiveis/);
    });

    it('NcAc2ListaMestreTab.tsx não re-injeta NCAC2_SETORES_HOMOLOGADOS no filtro de setores', () => {
      const filePath = path.resolve(__dirname, '../src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');

      expect(content).not.toMatch(/NCAC2_SETORES_HOMOLOGADOS\.forEach\([^)]*set\.add/);
    });
  });
});
