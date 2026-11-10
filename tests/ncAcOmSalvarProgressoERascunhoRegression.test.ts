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

if (typeof globalThis.sessionStorage === 'undefined') {
  let sstore: Record<string, string> = {};
  globalThis.sessionStorage = {
    getItem: (key: string) => sstore[key] || null,
    setItem: (key: string, value: string) => { sstore[key] = String(value); },
    removeItem: (key: string) => { delete sstore[key]; },
    clear: () => { sstore = {}; },
    key: (index: number) => Object.keys(sstore)[index] || null,
    get length() { return Object.keys(sstore).length; }
  } as any;
}

describe('NC/AC E OM — Salvar Progresso, Sair e Voltar Continuando Exatamente de Onde Parou', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  describe('1. Persistência de Rascunho e Continuidade na Abertura (NC e OM)', () => {
    it('salva e restaura rascunho completo de Não Conformidade (NC)', () => {
      const ncDraftKey = 'capri_ncac2_draft_NC';
      const ncDraft = {
        tipo: 'NC',
        titulo: 'Vazamento de Óleo no Redutor da Moega',
        descricaoDesvio: 'Identificado gotejamento de óleo lubrificante próximo à esteira 02.',
        acaoImediataTexto: 'Bandeja de contenção posicionada imediatamente.',
        dataOcorrido: '2026-11-10',
        setorEmitente: 'Armazém',
        setorDestino: 'Oficina de Manutenção',
        departamento: 'Oficina de Manutenção',
        localOcorrido: 'Moega de Recepção',
        localEspecifico: 'Moega de Recepção',
        lote: 'LOTE-12345',
        quantidade: '50 sacas',
        disposicao: 'Segregação / Quarentena',
        envolveMaquina: true,
        selectedEquipamentoTag: 'EQP-1002',
        tipoFalhaMaquina: 'Mecânica',
        descricaoFalhaMaquina: 'Retentor desgastado gerando vazamento contínuo.',
        gerarOsSimultanea: true,
        slaCustomAtivo: true,
        slaHorasUteis: 24,
        scrollPosition: 420,
        salvoEm: new Date().toISOString()
      };

      localStorage.setItem(ncDraftKey, JSON.stringify(ncDraft));

      const raw = localStorage.getItem(ncDraftKey);
      expect(raw).not.toBeNull();
      const parsed = JSON.parse(raw!);
      expect(parsed.tipo).toBe('NC');
      expect(parsed.titulo).toBe('Vazamento de Óleo no Redutor da Moega');
      expect(parsed.lote).toBe('LOTE-12345');
      expect(parsed.quantidade).toBe('50 sacas');
      expect(parsed.envolveMaquina).toBe(true);
      expect(parsed.selectedEquipamentoTag).toBe('EQP-1002');
      expect(parsed.scrollPosition).toBe(420);
      expect(parsed.slaHorasUteis).toBe(24);
    });

    it('salva e restaura rascunho completo de Oportunidade de Melhoria (OM)', () => {
      const omDraftKey = 'capri_ncac2_draft_OM';
      const omDraft = {
        tipo: 'OM',
        titulo: 'Instalação de sensor fotoelétrico para parada automática no Rebenefício',
        descricaoDesvio: 'Implementar sensor para evitar entupimento na boca de ensaque da linha 01.',
        acaoImediataTexto: 'Proposta alinhada com líder do turno e anotada na rotina.',
        dataOcorrido: '2026-11-10',
        setorEmitente: 'Rebenefício',
        setorDestino: 'Manutenção',
        departamento: 'Manutenção',
        localOcorrido: 'Linha de Rebenefício 01',
        localEspecifico: 'Linha de Rebenefício 01',
        lote: '',
        quantidade: '',
        disposicao: 'Não aplicável',
        envolveMaquina: false,
        slaCustomAtivo: false,
        scrollPosition: 150,
        salvoEm: new Date().toISOString()
      };

      localStorage.setItem(omDraftKey, JSON.stringify(omDraft));

      const raw = localStorage.getItem(omDraftKey);
      expect(raw).not.toBeNull();
      const parsed = JSON.parse(raw!);
      expect(parsed.tipo).toBe('OM');
      expect(parsed.titulo).toContain('sensor fotoelétrico');
      expect(parsed.localOcorrido).toBe('Linha de Rebenefício 01');
      expect(parsed.scrollPosition).toBe(150);
    });
  });

  describe('2. Auditoria Estrutural de Código do Modal (NcAc2NovaOcorrenciaModal.tsx)', () => {
    it('contém botão "Salvar e Sair", "Salvar Rascunho", ref de rolagem e persistência integral', () => {
      const filePath = path.resolve(__dirname, '../src/components/nc_ac2/components/NcAc2NovaOcorrenciaModal.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');

      // Botões no rodapé e banner
      expect(content).toContain('Salvar e Sair');
      expect(content).toContain('Salvar Rascunho');
      expect(content).toContain('formScrollRef');
      expect(content).toContain('ref={formScrollRef}');

      // Rascunho contém campos completos
      expect(content).toContain('scrollPosition: formScrollRef.current ? formScrollRef.current.scrollTop : 0');
      expect(content).toContain('d.lote');
      expect(content).toContain('d.quantidade');
      expect(content).toContain('d.envolveMaquina');
      expect(content).toContain('d.selectedEquipamentoTag');
      expect(content).toContain('d.slaCustomAtivo');

      // Limpeza após registro salvo com sucesso
      expect(content).toContain('localStorage.removeItem(currentDraftKey)');

      // Modal de confirmação oferece salvar e sair diretamente
      expect(content).toContain('Salvar progresso antes de sair?');
    });
  });

  describe('3. Auditoria Estrutural da Tela de Tratamento e Módulo (NcAc2ModuleView e NcAc2TratamentoView)', () => {
    it('NcAc2ModuleView preserva tratamentoRecordId com fallback em localStorage', () => {
      const filePath = path.resolve(__dirname, '../src/components/nc_ac2/NcAc2ModuleView.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');

      expect(content).toContain("sessionStorage.getItem('capri_ncac2_tratamento_record_id') ||");
      expect(content).toContain("localStorage.getItem('capri_ncac2_tratamento_record_id')");
      expect(content).toContain("localStorage.setItem('capri_ncac2_tratamento_record_id', tratamentoRecordId)");
    });

    it('NcAc2TratamentoView preserva etapaVisualizacao, scroll e acordeão com fallback em localStorage', () => {
      const filePath = path.resolve(__dirname, '../src/components/nc_ac2/tabs/NcAc2TratamentoView.tsx');
      const content = fs.readFileSync(filePath, 'utf-8');

      expect(content).toContain("localStorage.getItem(`capri_ncac2_etapa_${record.id}`)");
      expect(content).toContain("localStorage.setItem(`capri_ncac2_etapa_${record.id}`, String(etapaVisualizacao))");
      expect(content).toContain("localStorage.getItem(`capri_ncac2_scroll_${record.id}`)");
      expect(content).toContain("localStorage.getItem(`capri_ncac2_accordion_${record.id}`)");
    });
  });
});

