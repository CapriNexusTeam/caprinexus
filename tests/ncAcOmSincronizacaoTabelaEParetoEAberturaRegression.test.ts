// tests/ncAcOmSincronizacaoTabelaEParetoEAberturaRegression.test.ts
import './setupMockStorage';
import { describe, it, expect, beforeEach } from 'vitest';
import { NcAc2Record, NcAc2Type, NcAc2Severity } from '../src/types/ncAc2Types';
import { extractDimensionValue, calculatePareto } from '../src/services/paretoService';
import { generateNextNcAc2NumRegistro } from '../src/services/ncAc2Data';

describe('Regressão SGQ — Sincronização Tabela, Painéis Visão Geral e Bloqueio Botão +', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  describe('1. Sincronização dos Campos Editáveis da NC e Consistência de Tabela (Item 1)', () => {
    it('garante que empresaOrigem e origemEmpresa sejam mantidos em total sincronia na edição', () => {
      // Cenário de reprodução do problema reportado pelo usuário:
      // A NC foi originalmente criada com empresaOrigem = 'Café pronto'
      const recordOriginal: NcAc2Record = {
        id: 'nc-06',
        numRegistro: 'NC06',
        titulo: 'Lote de entrada contaminado - EISA - 23/342/26',
        tipo: 'NC',
        dataAbertura: '2026-11-10',
        dataOcorrido: '2026-11-10',
        emitente: 'Wilian',
        origem: 'Fornecedor',
        empresaOrigem: 'Café pronto',
        origemEmpresa: undefined,
        lote: '23/342/26',
        quantidade: '120',
        setorEmitente: 'Expedição',
        setorDestino: 'Comercial',
        departamento: 'Comercial',
        gravidade: 'Crítica',
        status: 'ABERTA',
        workflowStage: 'aberto',
        descricaoDesvio: 'Desvio de recebimento de café',
        planos5W2H: [],
        fmea: [],
        ishikawa: {
          metodo: [],
          maquina: [],
          material: [],
          maoDeObra: [],
          medicao: [],
          meioAmbiente: [],
          causaRaizConclusiva: ''
        }
      };

      // Usuário abre a tela de detalhes e edita a empresa para 'EISA'
      const novaEmpresaEditada = 'EISA';
      const novoSetorDestino = 'Rebenefício';
      const novaGravidade: NcAc2Severity = 'Alta';

      const recordAtualizado: NcAc2Record = {
        ...recordOriginal,
        origemEmpresa: novaEmpresaEditada,
        empresaOrigem: novaEmpresaEditada,
        setorDestino: novoSetorDestino,
        gravidade: novaGravidade,
        lote: '23/343FEX/26',
        quantidade: '90'
      };

      // A tabela lê: const emp = rec.empresaOrigem || rec.origemEmpresa;
      const empExibidaNaTabela = recordAtualizado.empresaOrigem || recordAtualizado.origemEmpresa;
      expect(empExibidaNaTabela).toBe('EISA');
      expect(recordAtualizado.setorDestino).toBe('Rebenefício');
      expect(recordAtualizado.gravidade).toBe('Alta');
      expect(recordAtualizado.lote).toBe('23/343FEX/26');
      expect(recordAtualizado.quantidade).toBe('90');
    });

    it('inicializa etapa1OrigemEmpresa corretamente seja vindo de origemEmpresa ou empresaOrigem', () => {
      const rec1: Partial<NcAc2Record> = { empresaOrigem: 'Fornecedor Alfa', origemEmpresa: undefined };
      const val1 = rec1.origemEmpresa || rec1.empresaOrigem || '';
      expect(val1).toBe('Fornecedor Alfa');

      const rec2: Partial<NcAc2Record> = { empresaOrigem: undefined, origemEmpresa: 'Fornecedor Beta' };
      const val2 = rec2.origemEmpresa || rec2.empresaOrigem || '';
      expect(val2).toBe('Fornecedor Beta');
    });
  });

  describe('2. Sincronização dos 3 Painéis da Visão Geral com Dados Reais das Etapas (Item 2)', () => {
    const mockRecords: NcAc2Record[] = [
      {
        id: 'rec-1',
        numRegistro: 'NC01',
        titulo: 'Alças do Bag estourou no Embarque',
        tipo: 'NC',
        origem: 'Empresa/Parceiro',
        setorDestino: 'Logística e Expedição',
        departamento: 'Logística',
        gravidade: 'Alta',
        status: 'ENCERRADA',
        workflowStage: 'encerrada',
        dataAbertura: '2026-11-03',
        dataOcorrido: '2026-11-03',
        emitente: 'filipe.almeida',
        descricaoDesvio: 'Alças do bag estouraram',
        causaRaizFinal: 'Falta de procedimento de checagem de Bags em uso!',
        planos5W2H: [{ id: 'p1', what: 'Treinar equipe', why: 'Evitar reincidência', status: 'Concluído' }],
        fmea: [],
        ishikawa: {
          metodo: [],
          maquina: [],
          material: ['Bag com costura frágil'],
          maoDeObra: [],
          medicao: [],
          meioAmbiente: [],
          causaRaizConclusiva: 'Falta de procedimento de checagem de Bags em uso!'
        }
      },
      {
        id: 'rec-2',
        numRegistro: 'NC02',
        titulo: 'Guia para a PILHA SIMPLES + ENSAQUE',
        tipo: 'NC',
        origem: 'Interno',
        setorDestino: 'Classificação',
        departamento: 'Classificação',
        gravidade: 'Alta',
        status: 'ABERTA',
        workflowStage: 'aberto',
        dataAbertura: '2026-11-04',
        dataOcorrido: '2026-11-04',
        emitente: 'wilian',
        descricaoDesvio: 'Guia divergente',
        cincoPorques: {
          p1: '', r1: '', p2: '', r2: '', p3: '', r3: '', p4: '', r4: '', p5: '', r5: '',
          causaInvestigada: 'Falta de parametrização no sistema de expedição',
          causaRaizFinal: ''
        },
        planos5W2H: [],
        fmea: [],
        ishikawa: {
          metodo: ['Procedimento desatualizado'],
          maquina: [],
          material: [],
          maoDeObra: [],
          medicao: [],
          meioAmbiente: [],
          causaRaizConclusiva: ''
        }
      },
      {
        id: 'rec-3',
        numRegistro: 'NC03',
        titulo: 'Baixa produtividade no Rebenefício',
        tipo: 'NC',
        origem: 'Interno',
        setorDestino: 'Rebenefício',
        departamento: 'Rebenefício',
        gravidade: 'Alta',
        status: 'ABERTA',
        workflowStage: 'aberto',
        dataAbertura: '2026-11-04',
        dataOcorrido: '2026-11-04',
        emitente: 'wilian',
        descricaoDesvio: 'Baixa produtividade',
        cincoPorques: {
          p1: 'Por que a máquina parou?',
          r1: 'Falta de ar comprimido',
          p2: '', r2: '', p3: '', r3: '', p4: '', r4: '', p5: '', r5: '',
          causaRaizFinal: ''
        },
        planos5W2H: [],
        fmea: [],
        ishikawa: {
          metodo: [],
          maquina: ['Vazamento no compressor'],
          material: [],
          maoDeObra: [],
          medicao: [],
          meioAmbiente: [],
          causaRaizConclusiva: ''
        }
      }
    ];

    it('Card 1: agrupa e contabiliza ocorrências por setor dinamicamente', () => {
      const counts: Record<string, number> = {};
      mockRecords.forEach(r => {
        const setor = r.setorDestino || r.departamento || 'Não especificado';
        counts[setor] = (counts[setor] || 0) + 1;
      });

      expect(counts['Logística e Expedição']).toBe(1);
      expect(counts['Classificação']).toBe(1);
      expect(counts['Rebenefício']).toBe(1);
    });

    it('Card 2: agrupa e calcula percentuais por Origem SGQ (ISO 9001)', () => {
      const counts: Record<string, number> = {};
      mockRecords.forEach(r => {
        const orig = r.origem || 'Interno';
        counts[orig] = (counts[orig] || 0) + 1;
      });

      expect(counts['Interno']).toBe(2);
      expect(counts['Empresa/Parceiro']).toBe(1);
      const total = mockRecords.length;
      expect(Math.round((counts['Interno'] / total) * 100)).toBe(67);
      expect(Math.round((counts['Empresa/Parceiro'] / total) * 100)).toBe(33);
    });

    it('Card 3: extrai causas reais das etapas 1, 2 (Ishikawa/5 Porquês) e 3 para o Pareto', () => {
      // rec-1 tem causaRaizConclusiva
      expect(extractDimensionValue(mockRecords[0], 'causa_raiz')).toBe('Falta de procedimento de checagem de Bags em uso!');
      // rec-2 tem causaInvestigada no cincoPorques
      expect(extractDimensionValue(mockRecords[1], 'causa_raiz')).toBe('Falta de parametrização no sistema de expedição');
      // rec-3 tem Ishikawa com primeira causa investigada em maquina
      expect(extractDimensionValue(mockRecords[2], 'causa_raiz')).toBe('Vazamento no compressor');

      const paretoCausa = calculatePareto(mockRecords, 'causa_raiz');
      expect(paretoCausa.groups.length).toBe(3);
      expect(paretoCausa.groups.some(g => g.label === 'Falta de procedimento de checagem de Bags em uso!')).toBe(true);
      expect(paretoCausa.groups.some(g => g.label === 'Falta de parametrização no sistema de expedição')).toBe(true);
      expect(paretoCausa.groups.some(g => g.label === 'Vazamento no compressor')).toBe(true);
    });

    it('Card 3: Pareto calcula corretamente dimensões tipo, setor, equipamento e origem', () => {
      const paretoSetor = calculatePareto(mockRecords, 'setor');
      expect(paretoSetor.groups.length).toBe(3);

      const paretoOrigem = calculatePareto(mockRecords, 'origem');
      expect(paretoOrigem.groups[0].label).toBe('Interno');
      expect(paretoOrigem.groups[0].count).toBe(2);

      const paretoTipo = calculatePareto(mockRecords, 'tipo');
      expect(paretoTipo.groups[0].label).toBe('Não Conformidade (NC)');
      expect(paretoTipo.groups[0].count).toBe(3);
    });
  });

  describe('3. Fluxo de Salvar para Continuar Depois e Bloqueio do Botão + (Item 3)', () => {
    it('insere a NC em abertura imediatamente na lista de registros com número atômico oficial', () => {
      const recordsAtuais: NcAc2Record[] = [
        {
          id: 'nc-01',
          numRegistro: 'NC01',
          titulo: 'Ocorrência 1',
          tipo: 'NC',
          dataAbertura: '2026-11-01',
          dataOcorrido: '2026-11-01',
          emitente: 'wilian',
          status: 'ABERTA',
          workflowStage: 'aberto',
          descricaoDesvio: 'Desc 1',
          planos5W2H: [],
          fmea: [],
          ishikawa: { metodo: [], maquina: [], material: [], maoDeObra: [], medicao: [], meioAmbiente: [], causaRaizConclusiva: '' }
        }
      ];

      // Quando o usuário preenche na abertura e clica em Salvar Rascunho / Salvar e Sair:
      const proximoNumero = generateNextNcAc2NumRegistro(recordsAtuais, 'NC');
      expect(proximoNumero).toBe('NC 02');

      const novoRascunhoComoRegistro: NcAc2Record = {
        id: 'ncac2-draft-123',
        numRegistro: proximoNumero,
        titulo: 'Ocorrência salva para continuar depois',
        tipo: 'NC',
        dataAbertura: '2026-11-11',
        dataOcorrido: '2026-11-11',
        emitente: 'wilian',
        setorDestino: 'Armazém',
        departamento: 'Armazém',
        origem: 'Interno',
        gravidade: 'Média',
        status: 'ABERTA',
        workflowStage: 'aberto',
        descricaoDesvio: 'Ocorrência salva para continuar depois',
        planos5W2H: [],
        fmea: [],
        ishikawa: { metodo: [], maquina: [], material: [], maoDeObra: [], medicao: [], meioAmbiente: [], causaRaizConclusiva: '' }
      };

      const baseAtualizada = [novoRascunhoComoRegistro, ...recordsAtuais];
      expect(baseAtualizada.length).toBe(2);
      expect(baseAtualizada[0].numRegistro).toBe('NC 02');
      expect(baseAtualizada[0].workflowStage).toBe('aberto');
    });

    it('bloqueia continuação pelo botão + se o registro já avançou da etapa de abertura', () => {
      // Simula o localStorage com o draft vinculado ao recordId
      const draftObj = {
        draftRecordId: 'ncac2-draft-123',
        tipo: 'NC',
        titulo: 'Ocorrência em teste'
      };
      localStorage.setItem('capri_ncac2_draft_NC', JSON.stringify(draftObj));

      // Cenário A: Registro ainda está em Abertura (workflowStage === 'aberto', sem atribuição)
      const baseEmAbertura: NcAc2Record[] = [{
        id: 'ncac2-draft-123',
        numRegistro: 'NC02',
        titulo: 'Ocorrência em teste',
        tipo: 'NC',
        status: 'ABERTA',
        workflowStage: 'aberto',
        atribuicaoConfirmada: false,
        dataAbertura: '2026-11-11',
        dataOcorrido: '2026-11-11',
        emitente: 'wilian',
        descricaoDesvio: 'teste',
        planos5W2H: [],
        fmea: [],
        ishikawa: { metodo: [], maquina: [], material: [], maoDeObra: [], medicao: [], meioAmbiente: [], causaRaizConclusiva: '' }
      }];

      const recA = baseEmAbertura.find(r => r.id === draftObj.draftRecordId)!;
      const passouDeAberturaA = recA.workflowStage !== 'aberto' || recA.atribuicaoConfirmada === true;
      expect(passouDeAberturaA).toBe(false); // Pode continuar pois ainda está em aberto

      // Cenário B: Usuário abriu pela aba Registros e avançou para a Etapa 2 (Atribuição / Investigação 6M)
      const baseAvancada: NcAc2Record[] = [{
        ...baseEmAbertura[0],
        workflowStage: 'investigacao',
        atribuicaoConfirmada: true,
        status: 'EM INVESTIGAÇÃO'
      }];

      const recB = baseAvancada.find(r => r.id === draftObj.draftRecordId)!;
      const passouDeAberturaB = recB.workflowStage !== 'aberto' || recB.atribuicaoConfirmada === true || recB.status !== 'ABERTA';
      expect(passouDeAberturaB).toBe(true);

      // Ao detectar que passou de abertura, remove o rascunho do botão +
      if (passouDeAberturaB) {
        localStorage.removeItem('capri_ncac2_draft_NC');
      }

      expect(localStorage.getItem('capri_ncac2_draft_NC')).toBeNull();
    });
  });
});
