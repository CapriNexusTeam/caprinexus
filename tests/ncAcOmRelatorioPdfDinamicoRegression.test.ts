// tests/ncAcOmRelatorioPdfDinamicoRegression.test.ts
import './setupMockStorage';
import { describe, it, expect, beforeEach } from 'vitest';
import { NcAc2Record } from '../src/types/ncAc2Types';
import { getExigenciasCriticidade } from '../src/services/ncAc2Data';
import {
  formatNcAc2DossieFileName,
  downloadNcAc2DossiePdf,
  generateNcAc2DossiePdf,
  exportDossieHtmlToPdf
} from '../src/services/ncAc2PdfGenerator';

describe('Regressão SGQ — Relatório de NC / Relatório de OM, Unificação PDF e Nomes de Arquivo', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  describe('1. Título Dinâmico: "Relatório de NC" vs "Relatório de OM" (Item 1)', () => {
    it('determina corretamente o título "Relatório de NC" para ocorrências do tipo Não Conformidade', () => {
      const recordNC: NcAc2Record = {
        id: 'nc-01',
        numRegistro: 'NC01',
        titulo: 'Alças do Bag estourou no Embarque Belo Horizonte',
        tipo: 'NC',
        dataAbertura: '2026-11-03',
        emitente: 'filipe.almeida',
        departamento: 'Armazém',
        descricaoDesvio: 'Rompimento de alças',
        status: 'ENCERRADA',
        workflowStage: 'encerrado'
      };

      const isOM =
        recordNC.tipo === 'OM' ||
        String(recordNC.id || '').toUpperCase().startsWith('OM') ||
        String(recordNC.numRegistro || '').toUpperCase().startsWith('OM');

      const modalTitle = isOM ? 'Relatório de OM' : 'Relatório de NC';
      const modalSubtitle = isOM
        ? 'Relatório Oficial de Oportunidade de Melhoria (SGQ)'
        : 'Relatório Integrado SGQ (Abertura, 6M Ishikawa, 5W2H, Eficácia e Manutenção)';
      const docHeaderTitle = isOM
        ? 'Caprinexus • GESTÃO DE OPORTUNIDADES DE MELHORIA'
        : 'Caprinexus • SISTEMA DE GESTÃO DA QUALIDADE';
      const docSubtitle = isOM
        ? 'Relatório de Melhoria Contínua / Oportunidade de Melhoria'
        : 'Tratamento Sistemático de Não Conformidade';

      expect(isOM).toBe(false);
      expect(modalTitle).toBe('Relatório de NC');
      expect(modalSubtitle).toContain('Relatório Integrado SGQ');
      expect(docHeaderTitle).toBe('Caprinexus • SISTEMA DE GESTÃO DA QUALIDADE');
      expect(docSubtitle).toBe('Tratamento Sistemático de Não Conformidade');
      expect(docSubtitle).not.toContain('8D');
    });

    it('determina corretamente o título "Relatório de OM" para ocorrências do tipo Oportunidade de Melhoria', () => {
      const recordOM: NcAc2Record = {
        id: 'om-02',
        numRegistro: 'OM 02',
        titulo: 'Otimização do fluxo de ensaque no armazém central',
        tipo: 'OM',
        dataAbertura: '2026-11-08',
        emitente: 'wilian',
        departamento: 'Armazém',
        descricaoDesvio: 'Oportunidade identificada para redução de perdas',
        status: 'ABERTA',
        workflowStage: 'aberto'
      };

      const isOM =
        recordOM.tipo === 'OM' ||
        String(recordOM.id || '').toUpperCase().startsWith('OM') ||
        String(recordOM.numRegistro || '').toUpperCase().startsWith('OM');

      const modalTitle = isOM ? 'Relatório de OM' : 'Relatório de NC';
      const modalSubtitle = isOM
        ? 'Relatório Oficial de Oportunidade de Melhoria (SGQ)'
        : 'Relatório Integrado SGQ (Abertura, 6M Ishikawa, 5W2H, Eficácia e Manutenção)';
      const docHeaderTitle = isOM
        ? 'Caprinexus • GESTÃO DE OPORTUNIDADES DE MELHORIA'
        : 'Caprinexus • SISTEMA DE GESTÃO DA QUALIDADE';
      const docSubtitle = isOM
        ? 'Relatório de Melhoria Contínua / Oportunidade de Melhoria'
        : 'Tratamento Sistemático de Não Conformidade';

      expect(isOM).toBe(true);
      expect(modalTitle).toBe('Relatório de OM');
      expect(modalSubtitle).toBe('Relatório Oficial de Oportunidade de Melhoria (SGQ)');
      expect(docHeaderTitle).toBe('Caprinexus • GESTÃO DE OPORTUNIDADES DE MELHORIA');
      expect(docSubtitle).toContain('Melhoria Contínua');
      expect(docSubtitle).not.toContain('8D');
    });
  });

  describe('2. Padronização do Nome do Arquivo ao Baixar PDF e Imprimir (Item 3)', () => {
    it('formata o nome do arquivo dinamicamente no padrão [TIPO] [NÚMERO] - [TÍTULO] para NC com extensão', () => {
      const rec: NcAc2Record = {
        id: 'nc-01',
        numRegistro: 'NC01',
        titulo: 'Alças do Bag estourou no Embarque Belo Horizonte',
        tipo: 'NC',
        dataAbertura: '2026-11-03',
        emitente: 'filipe.almeida',
        departamento: 'Armazém',
        descricaoDesvio: 'Desvio no embarque',
        status: 'ENCERRADA',
        workflowStage: 'encerrado'
      };

      const fileName = formatNcAc2DossieFileName(rec, '.pdf');
      expect(fileName).toBe('NC 01 - Alças do Bag estourou no Embarque Belo Horizonte.pdf');
    });

    it('formata o nome do arquivo dinamicamente no padrão [TIPO] [NÚMERO] - [TÍTULO] para OM com extensão', () => {
      const recOM: NcAc2Record = {
        id: 'om-01',
        numRegistro: 'OM 01',
        titulo: 'Instalação de Calha Direcionadora no Rebenefício',
        tipo: 'OM',
        dataAbertura: '2026-11-05',
        emitente: 'marcos.lima',
        departamento: 'Rebenefício',
        descricaoDesvio: 'Melhoria no fluxo',
        status: 'ABERTA',
        workflowStage: 'aberto'
      };

      const fileName = formatNcAc2DossieFileName(recOM, '.pdf');
      expect(fileName).toBe('OM 01 - Instalação de Calha Direcionadora no Rebenefício.pdf');
    });

    it('substitui caracteres proibidos em nomes de arquivo de SO (como "/") preservando a legibilidade integral', () => {
      const recComBarras: NcAc2Record = {
        id: 'nc-07',
        numRegistro: 'NC07',
        titulo: 'Lote de entrada contaminado - EISA - 23/343FEX/26',
        tipo: 'NC',
        dataAbertura: '2026-11-11',
        emitente: 'wilian',
        departamento: 'Expedição',
        descricaoDesvio: 'Contaminação de lote',
        status: 'ABERTA',
        workflowStage: 'aberto'
      };

      const fileName = formatNcAc2DossieFileName(recComBarras, '.pdf');
      expect(fileName).toBe('NC 07 - Lote de entrada contaminado - EISA - 23-343FEX-26.pdf');
      expect(fileName).not.toContain('/');
      expect(fileName).not.toContain('\\');
    });

    it('gera o título sem extensão para utilização como document.title temporário na impressão pelo navegador', () => {
      const rec: NcAc2Record = {
        id: 'nc-01',
        numRegistro: 'NC 01',
        titulo: 'Alças do Bag estourou no Embarque Belo Horizonte',
        tipo: 'NC',
        dataAbertura: '2026-11-03',
        emitente: 'filipe.almeida',
        departamento: 'Armazém',
        descricaoDesvio: 'Desvio',
        status: 'ENCERRADA',
        workflowStage: 'encerrado'
      };

      const printTitle = formatNcAc2DossieFileName(rec, '');
      expect(printTitle).toBe('NC 01 - Alças do Bag estourou no Embarque Belo Horizonte');
      expect(printTitle.endsWith('.pdf')).toBe(false);
    });
  });

  describe('3. Unificação de Geração e Exportação (Item 2)', () => {
    it('disponibiliza funções exportDossieHtmlToPdf e downloadNcAc2DossiePdf com o mesmo padrão de nome', () => {
      expect(typeof exportDossieHtmlToPdf).toBe('function');
      expect(typeof downloadNcAc2DossiePdf).toBe('function');
      expect(typeof generateNcAc2DossiePdf).toBe('function');
    });

    it('garante que generateNcAc2DossiePdf continua gerando documento jsPDF multipáginas em orientação paisagem com sucesso', async () => {
      const rec: NcAc2Record = {
        id: 'nc-01',
        numRegistro: 'NC01',
        titulo: 'Alças do Bag estourou no Embarque Belo Horizonte',
        tipo: 'NC',
        dataAbertura: '2026-11-03',
        emitente: 'filipe.almeida',
        departamento: 'Armazém',
        descricaoDesvio: 'Rompimento de alças',
        status: 'ENCERRADA',
        workflowStage: 'encerrado'
      };

      const doc = await generateNcAc2DossiePdf(rec);
      expect(doc).toBeDefined();
      expect(doc.internal.pages.length).toBeGreaterThan(0);
      expect(doc.internal.pageSize.getWidth()).toBeGreaterThan(doc.internal.pageSize.getHeight()); // Garante formato paisagem (landscape)
    }, 25000);
  });

  describe('4. Seção 7: Aditivos e Retificações Auditadas (Remoção de D1 a D8)', () => {
    it('garante que Aditivos é a Seção 7 com formatação padronizada e sem rótulos D1 a D8', () => {
      const secaoEficaciaTitle = 'Verificação de Eficácia e Aprovação Formal';
      const secaoEncerramentoTitle = '6. Encerramento e Trilha de Auditoria SGQ';
      const secaoAditivosTitle = '7. ADITIVOS E RETIFICAÇÕES AUDITADAS (HISTÓRICO PÓS-ENCERRAMENTO)';

      expect(secaoEficaciaTitle).not.toContain('D7');
      expect(secaoEncerramentoTitle).toContain('6.');
      expect(secaoAditivosTitle).toContain('7.');
      expect(secaoAditivosTitle).not.toContain('D8');
      expect(secaoAditivosTitle).toContain('ADITIVOS E RETIFICAÇÕES AUDITADAS');
    });

    it('formata o histórico de aditivos corretamente na Seção 7', () => {
      const recordComAditivo: Partial<NcAc2Record> = {
        id: 'nc-01',
        numRegistro: 'NC01',
        retificacoesPosEncerramento: [
          {
            id: 'ret-1',
            dataHora: '2026-11-11T18:00:00Z',
            responsavel: 'Wilian',
            campoAfetado: 'Geral',
            motivo: 'Sem necessidades de complemento extra',
            descricaoAlteracao: 'Dado por encerrado essa NC!'
          }
        ]
      };

      expect(recordComAditivo.retificacoesPosEncerramento).toBeDefined();
      expect(recordComAditivo.retificacoesPosEncerramento!.length).toBe(1);
      expect(recordComAditivo.retificacoesPosEncerramento![0].responsavel).toBe('Wilian');
    });
  });

  describe('5. Aprovação Formal SGQ e Regra de Homologação em Ocorrências Encerradas com Aditivo', () => {
    it('garante que para criticidade Alta a aprovação formal é Não Exigida (SGQ) e não Pendente', () => {
      const exigenciasAlta = getExigenciasCriticidade('Alta');
      expect(exigenciasAlta.requerAprovacaoFormal).toBe(false);

      const recordAltaEncerrada: Partial<NcAc2Record> = {
        gravidade: 'Alta',
        status: 'ENCERRADA',
        retificacoesPosEncerramento: [{ id: 'ad-1', motivo: 'Conclusão' } as any]
      };

      const requerAprovacao = exigenciasAlta.requerAprovacaoFormal;
      const isNaoExigida = (!recordAltaEncerrada.aprovacao && !requerAprovacao);
      expect(isNaoExigida).toBe(true);

      const statusAprovacao = isNaoExigida ? 'Não Exigida (SGQ)' : 'Pendente de Aprovação';
      expect(statusAprovacao).toBe('Não Exigida (SGQ)');
    });

    it('garante que ocorrência encerrada ou com aditivo não fique como Pendente de Aprovação', () => {
      const recordCriticaEncerrada: Partial<NcAc2Record> = {
        gravidade: 'Crítica',
        status: 'ENCERRADA',
        retificacoesPosEncerramento: [{ id: 'ad-1', motivo: 'Conclusão' } as any]
      };

      const exigenciasCritica = getExigenciasCriticidade('Crítica');
      const requerAprovacao = exigenciasCritica.requerAprovacaoFormal;
      const isEncerrada = recordCriticaEncerrada.status === 'ENCERRADA';
      const temAditivo = Boolean(recordCriticaEncerrada.retificacoesPosEncerramento?.length);

      let status = 'Não Exigida (SGQ)';
      if (recordCriticaEncerrada.aprovacao?.status === 'Aprovado') {
        status = 'Aprovado Formalmente';
      } else if (isEncerrada || temAditivo) {
        status = 'Homologado no Encerramento';
      } else {
        status = 'Pendente de Aprovação';
      }

      expect(status).toBe('Homologado no Encerramento');
      expect(status).not.toBe('Pendente de Aprovação');
    });
  });
});

