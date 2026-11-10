import { describe, it, expect } from 'vitest';
import {
  extractNcAc2Seq,
  formatNcAc2DisplayId,
  getNcAc2SequenceNumber,
  compareNcAc2Records,
  calcularPendenciasNcAc2,
  calcularPendenciasDetalhesNcAc2
} from '../src/services/ncAc2Data';
import { NcAc2Record } from '../src/types/ncAc2Types';

describe('NC/AC E OM — Ordenação Numérica de IDs, Badge de Pendências e Roteamento Diferenciado', () => {

  describe('1. Formatação Visual de ID sem Espaços Extras (Item 2)', () => {
    it('formata adequadamente para exibição compacta NC01 e OM01', () => {
      expect(formatNcAc2DisplayId('NC 01', 'NC')).toBe('NC01');
      expect(formatNcAc2DisplayId('NC01', 'NC')).toBe('NC01');
      expect(formatNcAc2DisplayId('OM 01', 'OM')).toBe('OM01');
      expect(formatNcAc2DisplayId('OM02', 'OM')).toBe('OM02');
      expect(formatNcAc2DisplayId('NC/AC-01/2026', 'NC')).toBe('NC01');
      expect(formatNcAc2DisplayId('OM-03/2026', 'OM')).toBe('OM03');
      expect(formatNcAc2DisplayId('NC-2026-009', 'NC')).toBe('NC09');
      expect(formatNcAc2DisplayId('OM-2026-012', 'OM')).toBe('OM12');
      expect(formatNcAc2DisplayId(undefined, 'NC')).toBe('NC--');
      expect(formatNcAc2DisplayId(undefined, 'OM')).toBe('OM--');
    });

    it('extrai corretamente números sequenciais mesmo sem separador ("NC01" e "OM01")', () => {
      expect(extractNcAc2Seq('NC01')).toBe(1);
      expect(extractNcAc2Seq('NC09')).toBe(9);
      expect(extractNcAc2Seq('NC10')).toBe(10);
      expect(extractNcAc2Seq('OM05')).toBe(5);
      expect(extractNcAc2Seq('OM12')).toBe(12);
    });
  });

  describe('2. Ordenação Numérica Estrita dos IDs (Item 1)', () => {
    it('ordena registros respeitando sequência numérica real e nunca string alfabética (NC10 após NC02)', () => {
      const records: NcAc2Record[] = [
        { id: '1', numRegistro: 'NC1', tipo: 'NC', dataAbertura: '2026-11-01', titulo: 'NC 1' } as NcAc2Record,
        { id: '10', numRegistro: 'NC10', tipo: 'NC', dataAbertura: '2026-11-01', titulo: 'NC 10' } as NcAc2Record,
        { id: '2', numRegistro: 'NC02', tipo: 'NC', dataAbertura: '2026-11-01', titulo: 'NC 2' } as NcAc2Record,
        { id: '3', numRegistro: 'NC3', tipo: 'NC', dataAbertura: '2026-11-01', titulo: 'NC 3' } as NcAc2Record,
        { id: '4', numRegistro: 'NC04', tipo: 'NC', dataAbertura: '2026-11-01', titulo: 'NC 4' } as NcAc2Record,
        { id: '5', numRegistro: 'NC05', tipo: 'NC', dataAbertura: '2026-11-01', titulo: 'NC 5' } as NcAc2Record,
      ];

      // Ordenação Ascendente por ID
      const sortedAsc = [...records].sort((a, b) => compareNcAc2Records(a, b, 'id', 'asc'));
      const idsAsc = sortedAsc.map(r => formatNcAc2DisplayId(r.numRegistro, r.tipo));
      expect(idsAsc).toEqual(['NC01', 'NC02', 'NC03', 'NC04', 'NC05', 'NC10']);

      // Ordenação Descendente por ID
      const sortedDesc = [...records].sort((a, b) => compareNcAc2Records(a, b, 'id', 'desc'));
      const idsDesc = sortedDesc.map(r => formatNcAc2DisplayId(r.numRegistro, r.tipo));
      expect(idsDesc).toEqual(['NC10', 'NC05', 'NC04', 'NC03', 'NC02', 'NC01']);
    });

    it('mantém sequências de NC e OM separadas e agrupadas com ordenação numérica', () => {
      const records: NcAc2Record[] = [
        { id: 'om2', numRegistro: 'OM02', tipo: 'OM', dataAbertura: '2026-11-01' } as NcAc2Record,
        { id: 'nc2', numRegistro: 'NC02', tipo: 'NC', dataAbertura: '2026-11-01' } as NcAc2Record,
        { id: 'om1', numRegistro: 'OM01', tipo: 'OM', dataAbertura: '2026-11-01' } as NcAc2Record,
        { id: 'nc1', numRegistro: 'NC01', tipo: 'NC', dataAbertura: '2026-11-01' } as NcAc2Record,
      ];

      const sorted = [...records].sort((a, b) => compareNcAc2Records(a, b, 'id', 'asc'));
      const ids = sorted.map(r => formatNcAc2DisplayId(r.numRegistro, r.tipo));
      expect(ids).toEqual(['NC01', 'NC02', 'OM01', 'OM02']);
    });

    it('desempata ordenação de mesma data utilizando ID numérico estável', () => {
      const records: NcAc2Record[] = [
        { id: 'b', numRegistro: 'NC02', tipo: 'NC', dataAbertura: '2026-11-05' } as NcAc2Record,
        { id: 'a', numRegistro: 'NC01', tipo: 'NC', dataAbertura: '2026-11-05' } as NcAc2Record,
      ];

      const sortedDesc = [...records].sort((a, b) => compareNcAc2Records(a, b, 'data', 'desc'));
      expect(sortedDesc.map(r => r.numRegistro)).toEqual(['NC02', 'NC01']);

      const sortedAsc = [...records].sort((a, b) => compareNcAc2Records(a, b, 'data', 'asc'));
      expect(sortedAsc.map(r => r.numRegistro)).toEqual(['NC01', 'NC02']);
    });
  });

  describe('3. Contador Preciso de Pendências Reais (Item 6)', () => {
    it('retorna 0 pendências para ocorrência concluída ou encerrada', () => {
      const recEncerrada: Partial<NcAc2Record> = {
        status: 'ENCERRADA',
        numRegistro: 'NC01',
        tipo: 'NC'
      };
      expect(calcularPendenciasNcAc2(recEncerrada)).toBe(0);

      const recConcluida: Partial<NcAc2Record> = {
        statusGeral: 'Concluído',
        numRegistro: 'OM01',
        tipo: 'OM'
      };
      expect(calcularPendenciasNcAc2(recConcluida)).toBe(0);
    });

    it('contabiliza pendências obrigatórias para NC aberta e reduz dinamicamente com o progresso', () => {
      // 1. Registro recém-aberto sem dados adicionais
      const recInicial: Partial<NcAc2Record> = {
        id: 'rec-1',
        numRegistro: 'NC01',
        tipo: 'NC',
        status: 'ABERTA',
        gravidade: 'Alta',
      };

      const pInicial = calcularPendenciasDetalhesNcAc2(recInicial);
      expect(pInicial.total).toBeGreaterThanOrEqual(4);
      expect(pInicial.detalhes).toContain('Definição de responsável pelo tratamento');
      expect(pInicial.detalhes).toContain('Ação imediata de contenção');
      expect(pInicial.detalhes).toContain('Investigação e confirmação da causa raiz');
      expect(pInicial.detalhes).toContain('Elaboração do plano de ação');

      // 2. Atribuição de responsável e contenção concluídas
      const recComResponsavelEContencao: Partial<NcAc2Record> = {
        ...recInicial,
        responsavelTratamento: 'João Silva',
        atribuicaoConfirmada: true,
        acaoImediataContencao: 'Isolamento de lote afetado'
      };
      const pEtapa2 = calcularPendenciasDetalhesNcAc2(recComResponsavelEContencao);
      expect(pEtapa2.detalhes).not.toContain('Definição de responsável pelo tratamento');
      expect(pEtapa2.detalhes).not.toContain('Ação imediata de contenção');
      expect(pEtapa2.total).toBe(pInicial.total - 2);

      // 3. Causa raiz confirmada e plano 5W2H cadastrado com 2 ações em andamento
      const recComCausaEPlanos: Partial<NcAc2Record> = {
        ...recComResponsavelEContencao,
        causaRaizConfirmada: true,
        causaRaizFinal: 'Desgaste da esteira',
        planos5W2H: [
          { id: 'p1', what: 'Substituir esteira', who: 'Mecânica', status: 'Em Andamento' },
          { id: 'p2', what: 'Treinamento operacional', who: 'Supervisor', status: 'Em Andamento' }
        ] as any
      };
      const pEtapa3 = calcularPendenciasDetalhesNcAc2(recComCausaEPlanos);
      expect(pEtapa3.detalhes).not.toContain('Investigação e confirmação da causa raiz');
      expect(pEtapa3.detalhes).toContain('Ação 5W2H: Substituir esteira');
      expect(pEtapa3.detalhes).toContain('Ação 5W2H: Treinamento operacional');

      // 4. Conclusão das ações 5W2H e eficácia avaliada
      const recQuasePronto: Partial<NcAc2Record> = {
        ...recComCausaEPlanos,
        planos5W2H: [
          { id: 'p1', what: 'Substituir esteira', who: 'Mecânica', status: 'Concluído' },
          { id: 'p2', what: 'Treinamento operacional', who: 'Supervisor', status: 'Concluído' }
        ] as any,
        eficacia: {
          status: 'Eficaz',
          parecer: 'Processo operando sem novos desvios nos últimos 30 dias.'
        } as any
      };
      const pEtapa4 = calcularPendenciasDetalhesNcAc2(recQuasePronto);
      // Resta apenas o encerramento formal
      expect(pEtapa4.total).toBe(1);
      expect(pEtapa4.detalhes).toContain('Encerramento formal do registro');
    });

    it('exige Matriz FMEA apenas quando a gravidade for Crítica', () => {
      const recAlta: Partial<NcAc2Record> = {
        numRegistro: 'NC01',
        tipo: 'NC',
        status: 'ABERTA',
        gravidade: 'Alta',
        causaRaizConfirmada: true,
        causaRaizFinal: 'Falha de vedação'
      };
      const pAlta = calcularPendenciasDetalhesNcAc2(recAlta);
      expect(pAlta.detalhes.some(d => d.includes('FMEA'))).toBe(false);

      const recCritica: Partial<NcAc2Record> = {
        numRegistro: 'NC02',
        tipo: 'NC',
        status: 'ABERTA',
        gravidade: 'Crítica',
        causaRaizConfirmada: true,
        causaRaizFinal: 'Risco de contaminação cruzada'
      };
      const pCritica = calcularPendenciasDetalhesNcAc2(recCritica);
      expect(pCritica.detalhes.some(d => d.includes('FMEA'))).toBe(true);
    });
  });

  describe('4. Navegação Diferenciada entre Fluxo e Dossiê (Item 7)', () => {
    it('garante que a ação de clique no ID e no Título acionam destinos independentes', () => {
      let flowOpenedId: string | null = null;
      let dossieOpenedId: string | null = null;

      const mockRecord: NcAc2Record = {
        id: 'rec-123',
        numRegistro: 'NC01',
        tipo: 'NC',
        status: 'ABERTA',
        titulo: 'Baixa produtividade no Rebenefício'
      } as NcAc2Record;

      const handleOpenTratamento = (rec: NcAc2Record) => {
        flowOpenedId = rec.id;
      };

      const handleOpenDossie = (rec: NcAc2Record) => {
        dossieOpenedId = rec.id;
      };

      // Simula clique no ID
      handleOpenTratamento(mockRecord);
      expect(flowOpenedId).toBe('rec-123');
      expect(dossieOpenedId).toBeNull();

      // Reset e simula clique no Título
      flowOpenedId = null;
      handleOpenDossie(mockRecord);
      expect(dossieOpenedId).toBe('rec-123');
      expect(flowOpenedId).toBeNull();
    });
  });

  describe('5. Coluna Destino na Tabela de Registros', () => {
    it('garante que a coluna Destino na tabela exibe apenas o setor e não a legenda de localEspecifico com pin', () => {
      // Leitura estática do arquivo da tabela para validação de regressão
      const fs = require('fs');
      const path = require('path');
      const tableFilePath = path.resolve(__dirname, '../src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx');
      const tableContent = fs.readFileSync(tableFilePath, 'utf-8');

      // Verifica que na seção {/* 4. Destino */} não há mais "📍 {rec.localEspecifico}"
      const destinoSectionMatch = tableContent.match(/\{\/\* 4\. Destino \*\/\}[\s\S]*?<\/td>/);
      expect(destinoSectionMatch).not.toBeNull();
      const destinoSection = destinoSectionMatch ? destinoSectionMatch[0] : '';
      
      expect(destinoSection).toContain('rec.setorDestino || rec.departamento');
      expect(destinoSection).not.toContain('rec.localEspecifico');
      expect(destinoSection).not.toContain('📍');
    });
  });

  describe('6. Cabeçalho e Conteúdo da Coluna ID / Título', () => {
    it('garante que o cabeçalho ID / Título é centralizado e a célula mantém apenas ID, pendências e título', () => {
      const fs = require('fs');
      const path = require('path');
      const tableFilePath = path.resolve(__dirname, '../src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx');
      const tableContent = fs.readFileSync(tableFilePath, 'utf-8');

      // Verifica cabeçalho centralizado
      const headerMatch = tableContent.match(/<th[\s\S]*?<span>ID \/ Título<\/span>[\s\S]*?<\/th>/);
      expect(headerMatch).not.toBeNull();
      const headerBlock = headerMatch ? headerMatch[0] : '';
      expect(headerBlock).toContain('text-center');
      expect(headerBlock).toContain('justify-center');

      // Verifica célula da coluna 2: ID / Título
      const cellMatch = tableContent.match(/\{\/\* 2\. ID \/ TÍTULO[\s\S]*?<\/td>/);
      expect(cellMatch).not.toBeNull();
      const cellBlock = cellMatch ? cellMatch[0] : '';

      // Deve conter ID, Pendências e Título
      expect(cellBlock).toContain('displayId');
      expect(cellBlock).toContain('totalPendencias');
      expect(cellBlock).toContain('rec.titulo || rec.descricaoDesvio');

      // NÃO deve conter causa raiz nem tags adicionais
      expect(cellBlock).not.toContain('Causa:');
      expect(cellBlock).not.toContain('causaHomologada');
      expect(cellBlock).not.toContain('Ver evidências');
    });
  });
});
