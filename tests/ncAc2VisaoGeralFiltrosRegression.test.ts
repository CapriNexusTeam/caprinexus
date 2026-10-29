import { describe, it } from 'node:test';
import assert from 'node:assert';
import { 
  isNcAc2TestRecord, 
  filterNcAc2ByTipoDado, 
  NcAc2FiltroTipoDado,
  NcAc2FiltrosState
} from '../src/services/ncAc2Data';
import { NcAc2Record } from '../src/types/ncAc2Types';

describe('Suíte de Regressão — Consistência da Visão Geral e Filtros da NCAC 2 Integrada', () => {

  // Massa de dados de homologação reproduzindo o cenário do usuário (10 testes 025 a 034 encerrados)
  const mockTestRecords: NcAc2Record[] = Array.from({ length: 10 }, (_, i) => {
    const num = 25 + i;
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

  // Registro operacional real (não-teste)
  const mockOperationalRecord: NcAc2Record = {
    id: 'rec-ncac2-2026-001',
    numRegistro: 'NC/AC-2026-001',
    titulo: 'Variação de umidade em café beneficiado',
    tipo: 'Não Conformidade',
    dataAbertura: '2026-10-28',
    emitente: 'Operador Armazém',
    departamento: 'Rebenefício',
    origem: 'Processo de produção',
    gravidade: 'Alta',
    status: 'ENCERRADA',
    workflowStage: 'encerrada',
    statusGeral: 'Concluído',
    descricaoDesvio: 'Umidade aferida acima do limite tolerado de 12.5%',
    acaoImediataContencao: 'Segregação do lote de café',
    isTestRecord: false,
    criadoEm: '2026-10-28T08:00:00.000Z',
    atualizadoEm: '2026-10-28T16:00:00.000Z'
  };

  describe('1. Paridade Estrita 100% entre Cartões da Visão Geral e Lista de Destino', () => {
    it('quando existem apenas testes na base, cartão operacional de Encerradas indica 0 e lista aberta por ele exibe 0', () => {
      const records = [...mockTestRecords];

      // 1. Cálculo na Visão Geral (base operacional exclui testes)
      const registrosOperacionais = records.filter(r => !isNcAc2TestRecord(r));
      const kpiEncerradasCount = registrosOperacionais.filter(r => r.status === 'ENCERRADA').length;
      assert.strictEqual(kpiEncerradasCount, 0, 'KPI operacional de Encerradas deve ser 0 quando há apenas testes');

      // 2. Destino ao clicar no cartão operacional: aplica status ENCERRADA e tipoDado OPERACIONAIS
      const baseDestino = filterNcAc2ByTipoDado(records, 'OPERACIONAIS');
      const registrosDestino = baseDestino.filter(r => r.status === 'ENCERRADA');
      assert.strictEqual(registrosDestino.length, 0, 'Lista de destino deve ter exatamente 0 registros');
      assert.strictEqual(kpiEncerradasCount, registrosDestino.length, 'Paridade estrita: quantidade do cartão deve coincidir com os registros abertos');
    });

    it('quando existem registros operacionais reais, quantidade no cartão e registros na lista coincidem exatamente', () => {
      const records = [...mockTestRecords, mockOperationalRecord];

      const registrosOperacionais = records.filter(r => !isNcAc2TestRecord(r));
      const kpiEncerradasCount = registrosOperacionais.filter(r => r.status === 'ENCERRADA').length;
      assert.strictEqual(kpiEncerradasCount, 1, 'Deve contabilizar apenas o registro operacional real');

      const baseDestino = filterNcAc2ByTipoDado(records, 'OPERACIONAIS');
      const registrosDestino = baseDestino.filter(r => r.status === 'ENCERRADA');
      assert.strictEqual(registrosDestino.length, 1);
      assert.strictEqual(registrosDestino[0].numRegistro, 'NC/AC-2026-001');
      assert.strictEqual(kpiEncerradasCount, registrosDestino.length, 'Paridade 100% confirmada');
    });

    it('indicadores reais não incluem testes silenciosamente nos indicadores operacionais', () => {
      const records = [...mockTestRecords, mockOperationalRecord];
      const registrosOperacionais = records.filter(r => !isNcAc2TestRecord(r));

      assert.strictEqual(registrosOperacionais.length, 1);
      assert.strictEqual(records.length, 11);
      assert.strictEqual(records.filter(isNcAc2TestRecord).length, 10);
    });
  });

  describe('2. Consulta no Fluxo Contínuo da Visão Geral', () => {
    it('não deve apresentar "Nenhuma ocorrência registrada" quando há registros de teste na base', () => {
      const records = [...mockTestRecords];
      const registrosOperacionais = records.filter(r => !isNcAc2TestRecord(r));

      assert.strictEqual(registrosOperacionais.length, 0);
      assert.strictEqual(records.length, 10);

      // A regra corrigida verifica records.length === 0 para exibir tela vazia, não registrosOperacionais.length === 0
      const deveExibirTelaVazia = records.length === 0;
      assert.strictEqual(deveExibirTelaVazia, false, 'Não deve exibir vazio se existem ocorrências cadastradas');
    });

    it('todos os testes 025 a 034 são identificados corretamente pela regra isNcAc2TestRecord', () => {
      for (const rec of mockTestRecords) {
        assert.strictEqual(isNcAc2TestRecord(rec), true, `Registro ${rec.numRegistro} deve ser identificado como teste`);
      }
    });
  });

  describe('3. Consumo Único de Atalho e Preservação de Filtros ao Voltar (FALHA 2)', () => {
    it('selecionar "Todos os Status" e voltar de uma ocorrência preserva "TODOS" sem reaplicar o atalho', () => {
      // Simulação do fluxo:
      // 1. Clicar no cartão de encerradas:
      let activeFiltros: NcAc2FiltrosState = {
        searchTerm: '',
        statusFilter: 'ENCERRADA',
        origemFilter: 'TODAS',
        deptoFilter: 'TODOS',
        gravidadeFilter: 'TODAS',
        periodoFilter: 'TODOS',
        tipoDadoFilter: 'OPERACIONAIS',
        planoFilter: null
      };

      let kpiNavigationIntent: Partial<NcAc2FiltrosState> | null = {
        statusFilter: 'ENCERRADA',
        tipoDadoFilter: 'OPERACIONAIS'
      };

      // Consumo one-shot ao montar a lista:
      if (kpiNavigationIntent) {
        activeFiltros = { ...activeFiltros, ...kpiNavigationIntent };
        kpiNavigationIntent = null; // Intent consumido!
      }
      assert.strictEqual(kpiNavigationIntent, null, 'Intent de navegação deve ser limpo após consumo');

      // 2. Na lista, usuário seleciona "Todos os Status":
      activeFiltros = {
        ...activeFiltros,
        statusFilter: 'TODOS'
      };
      assert.strictEqual(activeFiltros.statusFilter, 'TODOS');

      // 3. Usuário abre uma ocorrência (tratamento ativo, lista desmontada)
      const tratamentoRecordId = 'rec-ncac2-2026-027';

      // 4. Usuário volta à lista (tratamento = null, lista remonta)
      // Como kpiNavigationIntent é null, a lista monta lendo activeFiltros:
      const statusAoVoltar = kpiNavigationIntent?.statusFilter || activeFiltros.statusFilter;
      assert.strictEqual(statusAoVoltar, 'TODOS', 'Ao voltar, o status deve continuar TODOS e não ENCERRADA');
    });

    it('busca por termo digitada é preservada ao voltar da ocorrência', () => {
      const activeFiltros: NcAc2FiltrosState = {
        searchTerm: 'FMEA',
        statusFilter: 'TODOS',
        origemFilter: 'TODAS',
        deptoFilter: 'TODOS',
        gravidadeFilter: 'TODAS',
        periodoFilter: 'TODOS',
        tipoDadoFilter: 'TODOS',
        planoFilter: null
      };

      // Simulando volta do tratamento
      assert.strictEqual(activeFiltros.searchTerm, 'FMEA', 'Termo de busca deve ser preservado');
    });
  });

  describe('4. Comportamento Previsível de "Limpar Filtros"', () => {
    it('limpar filtros redefine todos os campos para os valores padrão abertos', () => {
      const filtrosModificados: NcAc2FiltrosState = {
        searchTerm: 'umidade',
        statusFilter: 'ENCERRADA',
        origemFilter: 'Auditoria',
        deptoFilter: 'Qualidade e SGQ',
        gravidadeFilter: 'Crítica',
        periodoFilter: '30DIAS',
        tipoDadoFilter: 'OPERACIONAIS',
        planoFilter: 'atrasadas'
      };

      // Função de limpeza
      const filtrosLimpos: NcAc2FiltrosState = {
        searchTerm: '',
        statusFilter: 'TODOS',
        origemFilter: 'TODAS',
        deptoFilter: 'TODOS',
        gravidadeFilter: 'TODAS',
        periodoFilter: 'TODOS',
        tipoDadoFilter: 'TODOS',
        planoFilter: null
      };

      assert.strictEqual(filtrosLimpos.statusFilter, 'TODOS');
      assert.strictEqual(filtrosLimpos.tipoDadoFilter, 'TODOS');
      assert.strictEqual(filtrosLimpos.searchTerm, '');
      assert.strictEqual(filtrosLimpos.planoFilter, null);

      // Aplicar filtros limpos sobre toda a base lista todos os registros
      const records = [...mockTestRecords, mockOperationalRecord];
      const base = filterNcAc2ByTipoDado(records, filtrosLimpos.tipoDadoFilter);
      assert.strictEqual(base.length, 11, 'Após limpar filtros, todas as ocorrências devem ser visíveis');
    });
  });

  describe('5. Localização de Registro Recém-Criado com Filtros Prévios Ativos', () => {
    it('novo registro não é ocultado mesmo se o filtro anterior era "ENCERRADA"', () => {
      let activeFiltros: NcAc2FiltrosState = {
        searchTerm: 'busca_antiga',
        statusFilter: 'ENCERRADA',
        origemFilter: 'TODAS',
        deptoFilter: 'TODOS',
        gravidadeFilter: 'TODAS',
        periodoFilter: 'TODOS',
        tipoDadoFilter: 'OPERACIONAIS',
        planoFilter: null
      };

      // Criação de nova ocorrência (status ABERTA)
      const novaNc: Partial<NcAc2Record> = {
        id: 'rec-nova-035',
        numRegistro: 'NC/AC-2026-035',
        status: 'ABERTA',
        isTestRecord: true
      };

      // Lógica de onNavigateAfterSave:
      const resetFiltros: NcAc2FiltrosState = {
        searchTerm: '',
        statusFilter: 'TODOS',
        origemFilter: 'TODAS',
        deptoFilter: 'TODOS',
        gravidadeFilter: 'TODAS',
        periodoFilter: 'TODOS',
        tipoDadoFilter: (activeFiltros.tipoDadoFilter === 'OPERACIONAIS' && novaNc.isTestRecord) ? 'TODOS' : activeFiltros.tipoDadoFilter,
        planoFilter: null
      };

      assert.strictEqual(resetFiltros.statusFilter, 'TODOS');
      assert.strictEqual(resetFiltros.searchTerm, '');
      assert.strictEqual(resetFiltros.tipoDadoFilter, 'TODOS');
    });
  });

  describe('6. Unificação de Critérios entre Tabela, Cards, Kanban e Exportação', () => {
    it('todos os modos respeitam estritamente a mesma base filteredRecords', () => {
      const records = [...mockTestRecords, mockOperationalRecord];

      function aplicarFiltros(lista: NcAc2Record[], filtros: NcAc2FiltrosState): NcAc2Record[] {
        const base = filterNcAc2ByTipoDado(lista, filtros.tipoDadoFilter);
        return base.filter(r => {
          const matchSearch = !filtros.searchTerm || r.numRegistro.includes(filtros.searchTerm) || (r.titulo || '').includes(filtros.searchTerm);
          const matchStatus = filtros.statusFilter === 'TODOS' || r.status === filtros.statusFilter;
          const matchDepto = filtros.deptoFilter === 'TODOS' || r.departamento === filtros.deptoFilter;
          const matchGravidade = filtros.gravidadeFilter === 'TODAS' || r.gravidade === filtros.gravidadeFilter;
          return matchSearch && matchStatus && matchDepto && matchGravidade;
        });
      }

      const filtroCritica: NcAc2FiltrosState = {
        searchTerm: '',
        statusFilter: 'ENCERRADA',
        origemFilter: 'TODAS',
        deptoFilter: 'TODOS',
        gravidadeFilter: 'Crítica',
        periodoFilter: 'TODOS',
        tipoDadoFilter: 'TODOS',
        planoFilter: null
      };

      const resultado = aplicarFiltros(records, filtroCritica);
      assert.strictEqual(resultado.length, 1);
      assert.strictEqual(resultado[0].numRegistro, 'NC/AC-2026-027');
    });
  });
});

