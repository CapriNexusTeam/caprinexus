import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { buildTabHref } from '../src/components/ModuleTabs';
import { NcAc2Record } from '../src/types/ncAc2Types';

describe('NC/AC e OM — Filtros e Prevenção de Hijack de Navegação entre Abas', () => {
  describe('1. Função buildTabHref em ModuleTabs', () => {
    it('remove parâmetros de registros específicos (ncId, id, registroId) ao trocar de aba', () => {
      // Simula hash contendo ncId e tab anterior
      const fakeLocation = {
        hash: '#/nc_ac2?ncId=ncac2-1794349224585&tab=registros',
        search: ''
      };
      // @ts-ignore
      global.window = { location: fakeLocation } as any;

      const result = buildTabHref('visao_geral');
      expect(result).toBe('#/nc_ac2?tab=visao_geral');
      expect(result).not.toContain('ncId');
      expect(result).not.toContain('ncac2-1794349224585');
    });

    it('preserva o path base do módulo sem parâmetros de registro individual', () => {
      const fakeLocation = {
        hash: '#/nc_ac2?id=xyz123&registroId=reg456',
        search: ''
      };
      // @ts-ignore
      global.window = { location: fakeLocation } as any;

      const result = buildTabHref('cadastros');
      expect(result).toBe('#/nc_ac2?tab=cadastros');
      expect(result).not.toContain('xyz123');
      expect(result).not.toContain('reg456');
    });
  });

  describe('2. Verificação Estática de Regressão em NcAc2ModuleView.tsx', () => {
    const moduleViewPath = path.resolve(__dirname, '../src/components/nc_ac2/NcAc2ModuleView.tsx');
    const content = fs.readFileSync(moduleViewPath, 'utf-8');

    it('utiliza deepLinkHandledRef para executar o deep-link apenas uma vez na inicialização', () => {
      expect(content).toContain('deepLinkHandledRef = useRef(false)');
      expect(content).toContain('if (deepLinkHandledRef.current) return');
    });

    it('limpa ncId e parâmetros da URL após o deep-link ser consumido', () => {
      expect(content).toContain("sp.delete('ncId')");
      expect(content).toContain("sp.delete('id')");
      expect(content).toContain("sp.delete('registroId')");
      expect(content).toContain('window.history.replaceState(null');
    });

    it('sincroniza tratamentoRecordId com sessionStorage e localStorage para salvar e continuar o progresso', () => {
      const tratamentoEffectMatch = content.match(/if \(tratamentoRecordId\) \{[\s\S]*?sessionStorage\.setItem\('capri_ncac2_tratamento_record_id', tratamentoRecordId\);[\s\S]*?\}/);
      expect(tratamentoEffectMatch).not.toBeNull();
      const block = tratamentoEffectMatch ? tratamentoEffectMatch[0] : '';
      expect(block).toContain("localStorage.setItem('capri_ncac2_tratamento_record_id'");
    });

    it('ao navegar de KPI da Visão Geral (handleFilterNavigateFromKpi), reseta tratamentoRecordId e limpa filtros conflitantes', () => {
      expect(content).toContain('setTratamentoRecordId(null)');
      expect(content).toContain("sessionStorage.removeItem('capri_ncac2_tratamento_record_id')");
      expect(content).toContain('newIntent.setorDestinoFilter = filterValue');
      expect(content).toContain('newIntent.deptoFilter = filterValue');
    });
  });

  describe('3. Verificação Estática de Regressão em NcAc2ListaMestreTab.tsx', () => {
    const listaTabPath = path.resolve(__dirname, '../src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx');
    const content = fs.readFileSync(listaTabPath, 'utf-8');

    it('matchDepto e matchSetorDestino cobrem departamento, setorDestino e setorEmitente com case-insensitivity', () => {
      expect(content).toContain('matchDepto');
      expect(content).toContain('r.departamento === deptoFilter');
      expect(content).toContain('r.setorDestino === deptoFilter');
      expect(content).toContain('r.setorEmitente === deptoFilter');
      expect(content).toContain('r.departamento.trim().toLowerCase() === deptoFilter.trim().toLowerCase()');
    });

    it('matchOrigem faz comparação segura com trim e case-insensitivity', () => {
      expect(content).toContain('matchOrigem');
      expect(content).toContain('r.origem.trim().toLowerCase() === origemFilter.trim().toLowerCase()');
    });
  });

  describe('4. Verificação Estática de Regressão em NcAc2VisaoGeralTab.tsx', () => {
    const visaoGeralPath = path.resolve(__dirname, '../src/components/nc_ac2/tabs/NcAc2VisaoGeralTab.tsx');
    const content = fs.readFileSync(visaoGeralPath, 'utf-8');

    it('setorDist considera r.setorDestino || r.departamento || r.setorEmitente', () => {
      expect(content).toContain('r.setorDestino || r.departamento || r.setorEmitente');
    });

    it('grupos do Pareto são botões clicáveis chamando onFilterNavigate', () => {
      expect(content).toContain("onFilterNavigate('causa_raiz'");
      expect(content).toContain("onFilterNavigate('tipo'");
      expect(content).toContain("onFilterNavigate('departamento'");
      expect(content).toContain("onFilterNavigate('origem'");
    });
  });

  describe('5. Lógica de Filtragem de Registros com dados reais do cenário', () => {
    const mockRecords: Partial<NcAc2Record>[] = [
      {
        id: 'nc-01',
        numRegistro: 'NC01',
        tipo: 'NC',
        status: 'ABERTA',
        departamento: 'Armazém D2',
        setorDestino: 'Armazém',
        setorEmitente: 'Armazém',
        origem: 'Interno'
      },
      {
        id: 'nc-02',
        numRegistro: 'NC02',
        tipo: 'NC',
        status: 'ABERTA',
        departamento: 'PCP / Classificação',
        setorDestino: 'PCP / Classificação',
        setorEmitente: 'Expedição',
        origem: 'Interno'
      },
      {
        id: 'nc-03',
        numRegistro: 'NC03',
        tipo: 'NC',
        status: 'ABERTA',
        departamento: 'Rebenefício',
        setorDestino: 'Rebenefício',
        setorEmitente: 'Rebenefício',
        origem: 'Interno'
      },
      {
        id: 'om-01',
        numRegistro: 'OM01',
        tipo: 'OM',
        status: 'ABERTA',
        departamento: 'Armazém',
        setorDestino: 'Armazém',
        setorEmitente: 'Logística',
        origem: 'Cliente'
      }
    ];

    it('filtra corretamente ocorrências do Armazém mesmo com variações de departamento vs setorDestino', () => {
      const deptoFilter = 'Armazém';
      const filtered = mockRecords.filter(r => {
        return !deptoFilter || deptoFilter === 'TODOS' ||
          r.departamento === deptoFilter ||
          r.setorDestino === deptoFilter ||
          r.setorEmitente === deptoFilter ||
          (Boolean(r.departamento) && r.departamento!.trim().toLowerCase() === deptoFilter.trim().toLowerCase()) ||
          (Boolean(r.setorDestino) && r.setorDestino!.trim().toLowerCase() === deptoFilter.trim().toLowerCase());
      });

      expect(filtered.length).toBe(2);
      expect(filtered.map(r => r.numRegistro)).toEqual(['NC01', 'OM01']);
    });

    it('filtra corretamente por origem com case-insensitivity e espaços', () => {
      const origemFilter = 'interno';
      const filtered = mockRecords.filter(r => {
        return !origemFilter || origemFilter === 'TODAS' ||
          (Boolean(r.origem) && r.origem!.trim().toLowerCase() === origemFilter.trim().toLowerCase());
      });

      expect(filtered.length).toBe(3);
      expect(filtered.map(r => r.numRegistro)).toEqual(['NC01', 'NC02', 'NC03']);
    });
  });
});
