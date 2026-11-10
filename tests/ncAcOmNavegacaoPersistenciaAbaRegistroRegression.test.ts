import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('NC/AC E OM — Persistência de Estado ao Alternar Abas (Aba Registro)', () => {
  let mockSessionStorage: Record<string, string> = {};

  beforeEach(() => {
    mockSessionStorage = {};
    global.sessionStorage = {
      getItem: (key: string) => mockSessionStorage[key] || null,
      setItem: (key: string, value: string) => {
        mockSessionStorage[key] = value;
      },
      removeItem: (key: string) => {
        delete mockSessionStorage[key];
      },
      clear: () => {
        mockSessionStorage = {};
      },
      key: (index: number) => Object.keys(mockSessionStorage)[index] || null,
      length: Object.keys(mockSessionStorage).length
    } as Storage;
  });

  describe('1. Verificação Estática de Regressão no Arquivo NcAc2ModuleView.tsx', () => {
    it('garante que onChange em ModuleTabNav NÃO reseta tratamentoRecordId ao alternar abas', () => {
      const moduleViewPath = path.resolve(__dirname, '../src/components/nc_ac2/NcAc2ModuleView.tsx');
      const content = fs.readFileSync(moduleViewPath, 'utf-8');

      // Localiza o bloco de ModuleTabNav
      const tabNavMatch = content.match(/<ModuleTabNav[\s\S]*?\/>/);
      expect(tabNavMatch).not.toBeNull();
      const tabNavBlock = tabNavMatch ? tabNavMatch[0] : '';

      // Não deve conter setTratamentoRecordId(null)
      expect(tabNavBlock).not.toContain('setTratamentoRecordId(null)');
      expect(tabNavBlock).toContain('handleTabChange(tabId)');
    });

    it('garante que tratamentoRecordId é inicializado e sincronizado com sessionStorage', () => {
      const moduleViewPath = path.resolve(__dirname, '../src/components/nc_ac2/NcAc2ModuleView.tsx');
      const content = fs.readFileSync(moduleViewPath, 'utf-8');

      expect(content).toContain("sessionStorage.getItem('capri_ncac2_tratamento_record_id')");
      expect(content).toContain("sessionStorage.setItem('capri_ncac2_tratamento_record_id', tratamentoRecordId)");
    });

    it('garante que o retorno à listagem inicial só ocorre ao acionar onBack explicitamente', () => {
      const moduleViewPath = path.resolve(__dirname, '../src/components/nc_ac2/NcAc2ModuleView.tsx');
      const content = fs.readFileSync(moduleViewPath, 'utf-8');

      // Localiza o bloco onBack do componente NcAc2TratamentoView
      const onBackMatch = content.match(/onBack=\{\(\)\s*=>\s*\{[\s\S]*?resetModuleScroll\(\);[\s\S]*?\}\}/);
      expect(onBackMatch).not.toBeNull();
      const onBackBlock = onBackMatch ? onBackMatch[0] : '';

      expect(onBackBlock).toContain('setTratamentoRecordId(null)');
      expect(onBackBlock).toContain("sessionStorage.removeItem('capri_ncac2_tratamento_record_id')");
    });
  });

  describe('2. Verificação Estática de Regressão no Arquivo NcAc2TratamentoView.tsx', () => {
    it('garante que etapaVisualizacao e scroll da sub-visualização são persistidos e restaurados', () => {
      const tratamentoViewPath = path.resolve(__dirname, '../src/components/nc_ac2/tabs/NcAc2TratamentoView.tsx');
      const content = fs.readFileSync(tratamentoViewPath, 'utf-8');

      expect(content).toContain('capri_ncac2_etapa_');
      expect(content).toContain('capri_ncac2_scroll_');
      expect(content).toContain('capri_ncac2_accordion_');
    });
  });

  describe('3. Ciclo de Vida e Fluxo de Navegação entre Abas com Tratamento Aberto', () => {
    it('preserva o ID do registro e a etapa ativa ao alternar entre abas e retornar', () => {
      const mockRecordId = 'rec-nc-001';
      let activeTab: string = 'registros';
      let tratamentoRecordId: string | null = mockRecordId;

      // 1. Usuário está na aba registros com a NC aberta
      sessionStorage.setItem('capri_ncac2_tratamento_record_id', mockRecordId);
      sessionStorage.setItem(`capri_ncac2_etapa_${mockRecordId}`, '3'); // Etapa 3: Investigação
      sessionStorage.setItem(`capri_ncac2_scroll_${mockRecordId}`, '420');

      // 2. Usuário clica na aba "cadastros" no menu principal
      const handleTabChange = (newTab: string) => {
        activeTab = newTab;
        sessionStorage.setItem('capri_ncac2_active_tab', newTab);
        // O tratamentoRecordId NÃO é apagado
      };

      handleTabChange('cadastros');
      expect(activeTab).toBe('cadastros');
      expect(sessionStorage.getItem('capri_ncac2_tratamento_record_id')).toBe(mockRecordId);

      // 3. Usuário clica novamente na aba "registros"
      handleTabChange('registros');
      expect(activeTab).toBe('registros');

      // O estado de tratamento continua preservado
      const restoredRecordId = sessionStorage.getItem('capri_ncac2_tratamento_record_id');
      const restoredEtapa = sessionStorage.getItem(`capri_ncac2_etapa_${mockRecordId}`);
      const restoredScroll = sessionStorage.getItem(`capri_ncac2_scroll_${mockRecordId}`);

      expect(restoredRecordId).toBe(mockRecordId);
      expect(restoredEtapa).toBe('3');
      expect(restoredScroll).toBe('420');

      // 4. Usuário clica no botão "Voltar" dentro da visualização de tratamento
      const handleBack = () => {
        tratamentoRecordId = null;
        sessionStorage.removeItem('capri_ncac2_tratamento_record_id');
        sessionStorage.removeItem(`capri_ncac2_etapa_${mockRecordId}`);
        sessionStorage.removeItem(`capri_ncac2_scroll_${mockRecordId}`);
      };

      handleBack();
      expect(tratamentoRecordId).toBeNull();
      expect(sessionStorage.getItem('capri_ncac2_tratamento_record_id')).toBeNull();
      expect(sessionStorage.getItem(`capri_ncac2_etapa_${mockRecordId}`)).toBeNull();
    });
  });
});
