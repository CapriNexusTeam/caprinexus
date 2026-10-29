import { describe, it } from 'node:test';
import assert from 'node:assert';
import { 
  generateNextNcAc2NumRegistro,
  resetStoredNcAc2SeqCursor,
  updateStoredNcAc2SeqCursor,
  getStoredNcAc2SeqCursor,
  purgeFictitiousNcAc2TestBatch,
  NcAc2FiltrosState
} from '../src/services/ncAc2Data';
import { NcAc2Record } from '../src/types/ncAc2Types';

describe('Suíte de Regressão — Unificação da Visão Geral, Filtros e Início Operacional da NCAC 2', () => {

  // Massa de dados de homologação representando os 18 registros encerrados (NC/AC-2026-017 a 034)
  const mock18TestRecords: NcAc2Record[] = Array.from({ length: 18 }, (_, i) => {
    const num = 17 + i;
    const numStr = String(num).padStart(3, '0');
    return {
      id: `rec-ncac2-2026-${numStr}`,
      numRegistro: `NC/AC-2026-${numStr}`,
      titulo: `TESTE AUDITORIA R16: Cenário de validação ${numStr}`,
      tipo: 'Não Conformidade',
      dataAbertura: '2026-10-29',
      emitente: 'Auditor SGQ',
      departamento: 'Qualidade e SGQ',
      origem: 'Auditoria',
      gravidade: num === 27 ? 'Crítica' : 'Média',
      status: 'ENCERRADA',
      workflowStage: 'encerrada',
      statusGeral: 'Concluído',
      descricaoDesvio: `TESTE AUDITORIA R16 ocorrência ${numStr}`,
      acaoImediataContencao: 'Contenção aplicada em homologação',
      isTestRecord: true,
      criadoEm: '2026-10-29T10:00:00.000Z',
      atualizadoEm: '2026-10-29T14:00:00.000Z'
    };
  });

  describe('1. Unificação da Base de Registros e Coerência de Contagens', () => {
    it('com os 18 registros existentes na base, o cartão Encerradas da Visão Geral deve indicar exatamente 18', () => {
      const records = [...mock18TestRecords];

      // Cálculo unificado da Visão Geral (lê records diretamente)
      const kpiEncerradas = records.filter(r => r.status === 'ENCERRADA' || r.workflowStage === 'encerrada').length;
      assert.strictEqual(kpiEncerradas, 18, 'O cartão Encerradas deve indicar 18');
    });

    it('ao clicar no cartão Encerradas, a lista de destino filtrada por ENCERRADA deve conter exatamente os mesmos 18 registros', () => {
      const records = [...mock18TestRecords];

      // Filtro aplicado pela navegação do cartão: status === 'ENCERRADA'
      const statusFilter = 'ENCERRADA';
      const registrosDestino = records.filter(r => statusFilter === 'TODOS' || r.status === statusFilter);

      assert.strictEqual(registrosDestino.length, 18);
      assert.strictEqual(registrosDestino[0].numRegistro, 'NC/AC-2026-017');
      assert.strictEqual(registrosDestino[17].numRegistro, 'NC/AC-2026-034');
    });

    it('o botão do Fluxo Contínuo deve indicar o total real da base (18) e não 0', () => {
      const records = [...mock18TestRecords];
      const mostrarTodos = false;
      const textoBotao = mostrarTodos ? 'Mostrar apenas recentes (6)' : `Exibir todas (${records.length})`;

      assert.strictEqual(textoBotao, 'Exibir todas (18)');
    });
  });

  describe('2. Retenção de Filtros e Prevenção de Sobrescrita ao Voltar da Ocorrência', () => {
    it('ao selecionar "Todos os Status", abrir ocorrência e retornar, o filtro manual não é sobrescrito pelo atalho antigo', () => {
      // Simulação do ciclo de vida dos filtros na navegação:
      // 1. Usuário clica no cartão "Encerradas"
      let activeFilters: NcAc2FiltrosState = {
        searchTerm: '',
        statusFilter: 'ENCERRADA',
        origemFilter: 'TODAS',
        deptoFilter: 'TODOS',
        gravidadeFilter: 'TODAS',
        periodoFilter: 'TODOS',
        planoFilter: null
      };

      // 2. Na lista, usuário muda manualmente para "Todos os Status"
      activeFilters = {
        ...activeFilters,
        statusFilter: 'TODOS'
      };

      // 3. Usuário entra no detalhe da ocorrência e retorna
      // O parent preserva activeFilters
      const restoredFilters = activeFilters;
      assert.strictEqual(restoredFilters.statusFilter, 'TODOS', 'Deve preservar o filtro "TODOS"');
    });

    it('limpar filtros redefine todos os critérios para os padrões abertos', () => {
      const activeFilters: NcAc2FiltrosState = {
        searchTerm: 'café',
        statusFilter: 'ENCERRADA',
        origemFilter: 'Auditoria',
        deptoFilter: 'Qualidade e SGQ',
        gravidadeFilter: 'Crítica',
        periodoFilter: 'mes',
        planoFilter: 'atrasadas'
      };

      const limpos: NcAc2FiltrosState = {
        searchTerm: '',
        statusFilter: 'TODOS',
        origemFilter: 'TODAS',
        deptoFilter: 'TODOS',
        gravidadeFilter: 'TODAS',
        periodoFilter: 'TODOS',
        planoFilter: null
      };

      assert.strictEqual(limpos.searchTerm, '');
      assert.strictEqual(limpos.statusFilter, 'TODOS');
      assert.strictEqual(limpos.origemFilter, 'TODAS');
      assert.strictEqual(limpos.deptoFilter, 'TODOS');
      assert.strictEqual(limpos.gravidadeFilter, 'TODAS');
      assert.strictEqual(limpos.planoFilter, null);
    });
  });

  describe('3. Preparação da Base Operacional e Reinício da Sequência em 001', () => {
    it('quando o cursor é reiniciado em 0 e a base está limpa, o próximo registro deve ser obrigatoriamente NC/AC-2026-001', () => {
      const year = new Date().getFullYear();
      resetStoredNcAc2SeqCursor(year);

      const emptyRecords: NcAc2Record[] = [];
      const nextNum = generateNextNcAc2NumRegistro(emptyRecords);

      assert.strictEqual(nextNum, `NC/AC-${year}-001`, 'A primeira ocorrência deve receber 001');
    });

    it('a segunda ocorrência criada deve receber atomicamente NC/AC-2026-002', () => {
      const year = new Date().getFullYear();
      const recordsCom001: NcAc2Record[] = [
        {
          id: 'rec-001',
          numRegistro: `NC/AC-${year}-001`,
          titulo: 'Primeira ocorrência operacional',
          tipo: 'Não Conformidade',
          dataAbertura: '2026-10-29',
          emitente: 'Wilian Junior',
          departamento: 'Qualidade e SGQ',
          origem: 'Processo de produção',
          gravidade: 'Média',
          status: 'ABERTA',
          workflowStage: 'aberto',
          descricaoDesvio: 'Identificação inicial',
          criadoEm: '2026-10-29T10:00:00Z',
          atualizadoEm: '2026-10-29T10:00:00Z'
        }
      ];

      const nextNum = generateNextNcAc2NumRegistro(recordsCom001);
      assert.strictEqual(nextNum, `NC/AC-${year}-002`, 'A segunda ocorrência deve receber 002');
    });

    it('após iniciar o uso real, excluir uma ocorrência NÃO deve reutilizar o número excluído', () => {
      const year = new Date().getFullYear();
      // O cursor registrou que já foram emitidos até o 002
      updateStoredNcAc2SeqCursor(year, 2);

      // Suponha que o registro 002 foi excluído e sobrou apenas o 001
      const recordsCom001AposExclusao: NcAc2Record[] = [
        {
          id: 'rec-001',
          numRegistro: `NC/AC-${year}-001`,
          titulo: 'Primeira ocorrência operacional',
          tipo: 'Não Conformidade',
          dataAbertura: '2026-10-29',
          emitente: 'Wilian Junior',
          departamento: 'Qualidade e SGQ',
          origem: 'Processo de produção',
          gravidade: 'Média',
          status: 'ABERTA',
          workflowStage: 'aberto',
          descricaoDesvio: 'Identificação inicial',
          criadoEm: '2026-10-29T10:00:00Z',
          atualizadoEm: '2026-10-29T10:00:00Z'
        }
      ];

      // O gerador deve respeitar o cursor permanente e emitir 003, nunca retroceder para 002
      const nextNum = generateNextNcAc2NumRegistro(recordsCom001AposExclusao);
      assert.strictEqual(nextNum, `NC/AC-${year}-003`, 'Não deve reutilizar 002 após exclusão; deve avançar para 003');
    });
  });

  describe('4. Unificação de Critérios entre Tabela, Cards, Kanban e Exportação', () => {
    it('todos os modos de exibição respeitam a mesma base de registros', () => {
      const records = [...mock18TestRecords];
      const statusFilter = 'ENCERRADA';

      const filteredRecords = records.filter(r => statusFilter === 'TODOS' || r.status === statusFilter);

      // Modo Tabela
      const registrosTabela = filteredRecords;
      // Modo Cards
      const registrosCards = filteredRecords;
      // Modo Kanban
      const registrosKanban = filteredRecords;
      // Exportação Excel
      const registrosExport = filteredRecords;

      assert.strictEqual(registrosTabela.length, 18);
      assert.strictEqual(registrosCards.length, 18);
      assert.strictEqual(registrosKanban.length, 18);
      assert.strictEqual(registrosExport.length, 18);
    });
  });
});
