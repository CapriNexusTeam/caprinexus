import { describe, it } from 'node:test';
import assert from 'node:assert';
import { exportBoletimDiarioPDF, prepareBoletimDiarioData } from '../src/services/pdfExportService';
import { ProductionEntry } from '../src/types';

/**
 * Utilitário para extrair texto dos fluxos internos das páginas do jsPDF
 */
function extractPdfStreamText(doc: any): string {
  const totalPages = doc.internal.getNumberOfPages();
  let text = '';
  for (let i = 1; i <= totalPages; i++) {
    const pageLines: string[] = doc.internal.pages[i] || [];
    for (const line of pageLines) {
      const matches = line.match(/\((?:\\.|[^()\\])*\)/g);
      if (matches) {
        text += matches.map(m => m.slice(1, -1).replace(/\\([()\\])/g, '$1')).join(' ') + ' ';
      }
    }
    text += '\n';
  }
  return text;
}

describe('Reformulação do PDF — Caprinexus | Boletim Diário Oficial', () => {

  it('1. Deve gerar o Boletim Diário para um dia sem apontamentos (0 sacas) com cabeçalho oficial e seções limpas', () => {
    const entries: ProductionEntry[] = [];
    const selectedDate = '2026-11-06';

    const data = prepareBoletimDiarioData(entries, selectedDate);
    assert.strictEqual(data.totalDia, 0, 'Total do dia deve ser 0');
    assert.strictEqual(data.date, '2026-11-06');

    const doc = exportBoletimDiarioPDF(data);
    assert.ok(doc, 'O documento jsPDF deve ser retornado');

    const totalPages = doc.internal.getNumberOfPages();
    assert.ok(totalPages >= 1, `Documento deve ter ao menos 1 página, obteve ${totalPages}`);

    const pdfText = extractPdfStreamText(doc);

    // Marca oficial Caprinexus presente
    assert.ok(pdfText.includes('CAPRINEXUS'), 'PDF deve conter a marca CAPRINEXUS no cabeçalho');
    assert.ok(pdfText.includes('Caprinexus'), 'PDF deve conter Caprinexus no rodapé oficial');

    // Título oficial do relatório
    assert.ok(pdfText.includes('BOLETIM DIÁRIO'), 'PDF deve conter o título oficial BOLETIM DIÁRIO');

    // Data de referência no padrão brasileiro
    assert.ok(pdfText.includes('06/11/2026'), 'PDF deve exibir a data formatada em dd/mm/aaaa (06/11/2026)');

    // Status operacional
    assert.ok(pdfText.includes('SEM APONTAMENTOS'), 'PDF de dia sem lançamentos deve indicar SEM APONTAMENTOS');

    // Seção 1 presente com os 8 setores
    assert.ok(pdfText.includes('DESEMPENHO OPERACIONAL POR SETOR E ATIVIDADE'), 'Deve conter a Seção 1');
    assert.ok(pdfText.includes('RECEBIMENTO'), 'Deve listar RECEBIMENTO');
    assert.ok(pdfText.includes('REBENEFÍCIO (PRODUÇÃO)'), 'Deve listar REBENEFÍCIO (PRODUÇÃO)');
    assert.ok(pdfText.includes('REBENEFÍCIO (REPASSE)'), 'Deve listar REBENEFÍCIO (REPASSE)');

    // Seção 2 presente
    assert.ok(pdfText.includes('RANKINGS OPERACIONAIS (DIA E SEMANA)'), 'Deve conter a Seção 2 de rankings');

    // Seção 3 presente com termo oficial Rebenefício
    assert.ok(pdfText.includes('REBENEFÍCIO'), 'Deve conter Seção de Rebenefício');
    assert.ok(pdfText.includes('PRODUÇÃO, REPASSE E ACOMPANHAMENTO MENSAL'), 'Deve conter subtítulo de produção e repasse');

    // Seção 4 consolidado
    assert.ok(pdfText.includes('CONSOLIDADO DE TITULARIDADE'), 'Deve conter Seção 4 de titularidade');

    // Rodapé oficial
    assert.ok(pdfText.includes('Página 1 de'), 'Rodapé deve conter Página 1 de X');

    // Regras de conformidade terminológica
    assert.ok(!pdfText.includes('beneficiamento'), 'Não deve conter o termo obsoleto "beneficiamento"');
    assert.ok(!pdfText.includes('Talos'), 'Não deve conter a marca legada "Talos"');
    assert.ok(!pdfText.includes('&'), 'Não deve conter o caractere comercial "&"');
  });

  it('2. Deve gerar o Boletim Diário com múltiplos lançamentos, parceiros terceiros e fluxo multi-página perfeito', () => {
    const selectedDate = '2026-11-06';
    const entries: ProductionEntry[] = [
      {
        id: '1',
        data: '2026-11-06',
        setor: 'RECEBIMENTO',
        atividade: 'RECEBIMENTO',
        tipoOperacao: 'PROPRIO',
        qtddSacas: 850,
        horasProducao: '06:30',
        horasSemProducao: '01:30',
        numColab: 4,
        detalhes: 'Lote de café arábica padrão exportação',
      },
      {
        id: '2',
        data: '2026-11-06',
        setor: 'REBENEFÍCIO',
        atividade: 'REBENEFÍCIO (PRODUÇÃO)',
        tipoOperacao: 'PROPRIO',
        qtddSacas: 920,
        horasProducao: '08:00',
        horasSemProducao: '00:48',
        numColab: 3,
        detalhes: 'Peneiras 16 acima',
      },
      {
        id: '3',
        data: '2026-11-06',
        setor: 'REBENEFÍCIO',
        atividade: 'REBENEFÍCIO (REPASSE)',
        tipoOperacao: 'PROPRIO',
        qtddSacas: 80,
        horasProducao: '01:00',
        horasSemProducao: '00:00',
        numColab: 2,
        detalhes: 'Retrabalho de catação',
      },
      {
        id: '4',
        data: '2026-11-06',
        setor: 'EXPEDIÇÃO',
        atividade: 'EXPEDIÇÃO (EMBARQUE)',
        tipoOperacao: 'TERCEIRO',
        clienteTerceiro: 'Fazenda Santa Tereza',
        numGuia: 'NF-10492',
        qtddSacas: 450,
        horasProducao: '04:00',
        horasSemProducao: '00:30',
        numColab: 5,
        detalhes: 'Container MSCU192830',
      },
      {
        id: '5',
        data: '2026-11-06',
        setor: 'EXPEDIÇÃO',
        atividade: 'EXPEDIÇÃO (ENSAQUE)',
        tipoOperacao: 'TERCEIRO',
        clienteTerceiro: 'Cafés Especiais do Sul',
        numGuia: 'NF-10493',
        qtddSacas: 300,
        horasProducao: '03:15',
        horasSemProducao: '00:45',
        numColab: 3,
        motivoParada: 'Manutenção da esteira ensacadeira',
        detalhes: 'Sacas de juta 60kg personalizadas',
      },
    ];

    // Gerar 25 clientes adicionais no histórico do ano para testar volume de terceiros e matriz
    for (let i = 1; i <= 25; i++) {
      entries.push({
        id: `hist_${i}`,
        data: '2026-08-15',
        setor: 'RECEBIMENTO',
        atividade: i % 2 === 0 ? 'RECEBIMENTO' : 'EXPEDIÇÃO (EMBARQUE)',
        tipoOperacao: 'TERCEIRO',
        clienteTerceiro: `Parceiro Agrícola ${i}`,
        numGuia: `GUIA-${2000 + i}`,
        qtddSacas: 100 * i,
        horasProducao: '05:00',
        horasSemProducao: '00:00',
        numColab: 2,
      });
    }

    const data = prepareBoletimDiarioData(entries, selectedDate);
    assert.strictEqual(data.totalDia, 2600, 'Total do dia deve ser 850 + 920 + 80 + 450 + 300 = 2600 sc');
    assert.strictEqual(data.terceiros.volumeDia, 750, 'Volume de terceiros no dia deve ser 450 + 300 = 750 sc');
    assert.strictEqual(data.rebeneficio.producao, 920, 'Produção de rebenefício deve ser 920 sc');
    assert.strictEqual(data.rebeneficio.repasse, 80, 'Repasse de rebenefício deve ser 80 sc');

    const doc = exportBoletimDiarioPDF(data);
    assert.ok(doc, 'O documento jsPDF deve ser retornado');

    const totalPages = doc.internal.getNumberOfPages();
    assert.ok(totalPages >= 2, `Com volume extenso de terceiros, o documento deve ter ao menos 2 páginas, obteve ${totalPages}`);

    const pdfText = extractPdfStreamText(doc);

    // Indicador operacional concluído
    assert.ok(pdfText.includes('OPERACIONAL CONCLUÍDO'), 'Deve exibir OPERACIONAL CONCLUÍDO');

    // Verificação de formatação numérica brasileira
    assert.ok(pdfText.includes('2.600 sc'), 'Deve conter 2.600 sc formatado com ponto');
    assert.ok(pdfText.includes('920 sc'), 'Deve conter 920 sc');
    assert.ok(pdfText.includes('750 sc'), 'Deve conter 750 sc');

    // Verificação de clientes terceiros
    assert.ok(pdfText.includes('Fazenda Santa Tereza'), 'Deve listar Fazenda Santa Tereza');
    assert.ok(pdfText.includes('Cafés Especiais do Sul'), 'Deve listar Cafés Especiais do Sul');
    assert.ok(pdfText.includes('NF-10492'), 'Deve conter número da guia');

    // Verificação da Seção 7 de Paradas Operacionais
    assert.ok(pdfText.includes('OCORRÊNCIAS E PARADAS OPERACIONAIS NO DIA'), 'Deve incluir a Seção 7 quando houver motivos de parada');
    assert.ok(pdfText.includes('Manutenção da esteira ensacadeira'), 'Deve listar o motivo da parada');

    // Verificação do rodapé em todas as páginas
    for (let p = 1; p <= totalPages; p++) {
      assert.ok(pdfText.includes(`Página ${p} de ${totalPages}`), `Deve conter "Página ${p} de ${totalPages}"`);
    }

    // Regras de conformidade estrita
    assert.ok(!pdfText.includes('&'), 'Não deve conter o caractere comercial "&"');
    assert.ok(!pdfText.includes('beneficiamento'), 'Não deve conter "beneficiamento"');
  });

  it('3. Deve suportar filtro por terceiro selecionado individual', () => {
    const selectedDate = '2026-11-06';
    const entries: ProductionEntry[] = [
      {
        id: '1',
        data: '2026-11-06',
        setor: 'EXPEDIÇÃO',
        atividade: 'EXPEDIÇÃO (EMBARQUE)',
        tipoOperacao: 'TERCEIRO',
        clienteTerceiro: 'Fazenda Santa Tereza',
        qtddSacas: 500,
      },
      {
        id: '2',
        data: '2026-11-06',
        setor: 'RECEBIMENTO',
        atividade: 'RECEBIMENTO',
        tipoOperacao: 'TERCEIRO',
        clienteTerceiro: 'Fazenda Monte Alegre',
        qtddSacas: 400,
      },
    ];

    const data = prepareBoletimDiarioData(entries, selectedDate, 'Fazenda Santa Tereza');
    const doc = exportBoletimDiarioPDF(data);
    const pdfText = extractPdfStreamText(doc);

    assert.ok(pdfText.includes('Fazenda Santa Tereza'), 'Deve conter o cliente filtrado');
    assert.ok(pdfText.includes('TOTAL CONSOLIDADO (Fazenda Santa Tereza)'), 'Rodapé da tabela deve especificar o cliente filtrado');
  });

  it('4. Deve validar que as 8 atividades operacionais e seus KPIs formatados estão presentes na Tabela 1', () => {
    const selectedDate = '2026-11-06';
    const entries: ProductionEntry[] = [
      { id: '1', data: '2026-11-06', setor: 'RECEBIMENTO', atividade: 'RECEBIMENTO', tipoOperacao: 'PROPRIO', qtddSacas: 1500, horasProducao: '08:00', horasSemProducao: '01:00', numColab: 4 },
      { id: '2', data: '2026-11-06', setor: 'REBENEFÍCIO', atividade: 'REBENEFÍCIO (PRODUÇÃO)', tipoOperacao: 'PROPRIO', qtddSacas: 800, horasProducao: '08:00', horasSemProducao: '00:00', numColab: 3 },
      { id: '3', data: '2026-11-06', setor: 'REBENEFÍCIO', atividade: 'REBENEFÍCIO (REPASSE)', tipoOperacao: 'PROPRIO', qtddSacas: 50, horasProducao: '01:00', horasSemProducao: '00:00', numColab: 2 },
      { id: '4', data: '2026-11-06', setor: 'EMBALAGEM', atividade: 'EMBALAGEM (STICKERS / VDP)', tipoOperacao: 'PROPRIO', qtddSacas: 600, horasProducao: '04:00', horasSemProducao: '02:00', numColab: 2 },
      { id: '5', data: '2026-11-06', setor: 'EXPEDIÇÃO', atividade: 'EXPEDIÇÃO (PILHA SIMPLES)', tipoOperacao: 'PROPRIO', qtddSacas: 400, horasProducao: '03:00', horasSemProducao: '01:00', numColab: 3 },
      { id: '6', data: '2026-11-06', setor: 'EXPEDIÇÃO', atividade: 'EXPEDIÇÃO (ENSAQUE)', tipoOperacao: 'PROPRIO', qtddSacas: 350, horasProducao: '03:30', horasSemProducao: '00:30', numColab: 3 },
      { id: '7', data: '2026-11-06', setor: 'EXPEDIÇÃO', atividade: 'EXPEDIÇÃO (EMBARQUE)', tipoOperacao: 'PROPRIO', qtddSacas: 700, horasProducao: '05:00', horasSemProducao: '01:00', numColab: 4 },
      { id: '8', data: '2026-11-06', setor: 'EMBALAGEM', atividade: 'EMBALAGEM (COLETA / VÁCUO)', tipoOperacao: 'PROPRIO', qtddSacas: 250, horasProducao: '02:30', horasSemProducao: '01:30', numColab: 2 },
    ];

    const data = prepareBoletimDiarioData(entries, selectedDate);
    const doc = exportBoletimDiarioPDF(data);
    const pdfText = extractPdfStreamText(doc);

    // Todas as 8 atividades operacionais oficiais
    const expectedActivities = [
      'RECEBIMENTO',
      'REBENEFÍCIO (PRODUÇÃO)',
      'REBENEFÍCIO (REPASSE)',
      'EMBALAGEM (STICKERS / VDP)',
      'EXPEDIÇÃO (PILHA SIMPLES)',
      'EXPEDIÇÃO (ENSAQUE)',
      'EXPEDIÇÃO (EMBARQUE)',
      'EMBALAGEM (COLETA / VÁCUO)',
    ];

    expectedActivities.forEach(act => {
      assert.ok(pdfText.includes(act), `Tabela 1 deve conter a atividade "${act}"`);
    });

    // Total de sacas: 1500+800+50+600+400+350+700+250 = 4650
    assert.ok(pdfText.includes('4.650 sc'), 'Deve exibir total consolidado de 4.650 sc formatado no padrão BR');

    // Totais de KPIs superiores
    assert.ok(pdfText.includes('VOLUME TOTAL DO DIA'), 'Deve exibir card VOLUME TOTAL DO DIA');
    assert.ok(pdfText.includes('OPERAÇÃO PRÓPRIA'), 'Deve exibir card OPERAÇÃO PRÓPRIA');
    assert.ok(pdfText.includes('REBENEFÍCIO (PROD / META)'), 'Deve exibir card REBENEFÍCIO');
  });

  it('5. Deve garantir conformidade total de layout, termos proibidos e identidade visual Caprinexus', () => {
    const selectedDate = '2026-11-06';
    const data = prepareBoletimDiarioData([], selectedDate);
    const doc = exportBoletimDiarioPDF(data);
    const pdfText = extractPdfStreamText(doc);

    // Marca oficial Caprinexus (sem Talos e sem variações não homologadas)
    assert.ok(pdfText.includes('Caprinexus'), 'Deve utilizar Caprinexus');
    assert.strictEqual(pdfText.includes('Talos'), false, 'Proibido utilizar "Talos"');

    // Proibido utilizar &
    assert.strictEqual(pdfText.includes('&'), false, 'Proibido utilizar o caractere comercial "&"');

    // Termo oficial Rebenefício (proibido beneficiamento)
    assert.ok(pdfText.includes('Rebenefício') || pdfText.includes('REBENEFÍCIO'), 'Deve conter Rebenefício');
    assert.strictEqual(pdfText.toLowerCase().includes('beneficiamento'), false, 'Proibido termo "beneficiamento"');
  });

  it('6. Deve gerar o formato executivo compacto em 4 páginas oficiais sem repetições visuais', () => {
    const selectedDate = '2026-11-06';
    const entries: ProductionEntry[] = [
      { id: '1', data: '2026-11-06', setor: 'RECEBIMENTO', atividade: 'RECEBIMENTO', tipoOperacao: 'PROPRIO', qtddSacas: 1200, horasProducao: '06:00' },
      { id: '2', data: '2026-11-06', setor: 'REBENEFÍCIO', atividade: 'REBENEFÍCIO (PRODUÇÃO)', tipoOperacao: 'PROPRIO', qtddSacas: 850, horasProducao: '07:30' },
      { id: '3', data: '2026-11-06', setor: 'REBENEFÍCIO', atividade: 'REBENEFÍCIO (REPASSE)', tipoOperacao: 'PROPRIO', qtddSacas: 80, horasProducao: '01:00' },
      { id: '4', data: '2026-11-06', setor: 'EXPEDIÇÃO', atividade: 'EXPEDIÇÃO (EMBARQUE)', tipoOperacao: 'TERCEIRO', clienteTerceiro: 'Exportadora Atlântica', qtddSacas: 950, horasProducao: '05:00' },
      { id: '5', data: '2026-11-05', setor: 'RECEBIMENTO', atividade: 'RECEBIMENTO', tipoOperacao: 'TERCEIRO', clienteTerceiro: 'Fazenda Bela Vista', qtddSacas: 1400, horasProducao: '07:00' },
    ];

    const data = prepareBoletimDiarioData(entries, selectedDate);
    const doc = exportBoletimDiarioPDF(data);
    const pdfText = extractPdfStreamText(doc);

    // 1. Resumo Executivo na Página 1
    assert.ok(pdfText.includes('RESUMO CONSOLIDADO POR TURNO DE TRABALHO'), 'Página 1 deve conter o Resumo Consolidado por Turno');
    assert.ok(pdfText.includes('DESTAQUES EXECUTIVOS DO DIA'), 'Página 1 deve conter destaques executivos');

    // 2. Desempenho Operacional na Página 2
    assert.ok(pdfText.includes('DESEMPENHO OPERACIONAL POR SETOR E ATIVIDADE'), 'Página 2 deve conter desempenho operacional');
    assert.ok(pdfText.includes('GUIAS E LOTES MOVIMENTADOS NO DIA'), 'Página 2 deve conter guias e lotes');

    // 3. Rebenefício e Terceiros na Página 3
    assert.ok(pdfText.includes('REBENEFÍCIO') && pdfText.includes('PRODUÇÃO, REPASSE E ACOMPANHAMENTO MENSAL'), 'Página 3 deve conter Rebenefício');
    assert.ok(pdfText.includes('PRESTAÇÃO A TERCEIROS'), 'Página 3 deve conter prestação a terceiros');

    // 4. Ocorrências e Tendências na Página 4
    assert.ok(pdfText.includes('OCORRÊNCIAS E PARADAS OPERACIONAIS NO DIA'), 'Página 4 deve conter paradas reais');
    assert.ok(pdfText.includes('RANKINGS OPERACIONAIS (DIA E SEMANA)'), 'Página 4 deve conter ranking semanal');
    assert.ok(pdfText.includes('EVOLUÇÃO HISTÓRICA ANUAL'), 'Página 4 deve conter evolução histórica anual');

    // Total de páginas no formato executivo deve ser exatamente 4
    const totalPages = doc.internal.getNumberOfPages();
    assert.strictEqual(totalPages, 4, `Relatório executivo deve ter exatamente 4 páginas (obteve ${totalPages})`);
    assert.ok(pdfText.includes('Página 4 de 4'), 'Última página deve possuir rodapé numerado Página 4 de 4');
  });

  it('7. Deve gerar o formato executivo consistente e sem erro em dias com volume zero (sem apontamentos)', () => {
    const selectedDate = '2026-11-06';
    const data = prepareBoletimDiarioData([], selectedDate);
    const doc = exportBoletimDiarioPDF(data);
    const pdfText = extractPdfStreamText(doc);

    assert.ok(pdfText.includes('BOLETIM DIÁRIO'), 'Deve conter cabeçalho oficial');
    assert.ok(pdfText.includes('RESUMO CONSOLIDADO POR TURNO DE TRABALHO'), 'Deve conter Resumo Consolidado');
    assert.ok(pdfText.includes('SEM APONTAMENTOS'), 'Deve indicar SEM APONTAMENTOS no dia sem dados');

    const totalPages = doc.internal.getNumberOfPages();
    assert.ok(totalPages >= 1 && totalPages <= 4, `Documento deve ser conciso (teve ${totalPages} páginas)`);
  });

  it('8. Modalidade A — Deve gerar o PDF diário com título BOLETIM DIÁRIO e referência individual', () => {
    const selectedDate = '2026-11-06';
    const entries: ProductionEntry[] = [
      {
        id: '1',
        data: '2026-11-06',
        setor: 'REBENEFÍCIO',
        atividade: 'REBENEFÍCIO (PRODUÇÃO)',
        tipoOperacao: 'PROPRIO',
        qtddSacas: 400,
        horasProducao: '04:00',
        horasSemProducao: '01:00',
        numColab: 3
      }
    ];

    const data = prepareBoletimDiarioData(entries, selectedDate, undefined, 'dia');
    assert.strictEqual(data.reportTitle, 'BOLETIM DIÁRIO');
    assert.strictEqual(data.badgeLabel, 'DATA DE REFERÊNCIA');
    assert.strictEqual(data.badgeValue, '06/11/2026');
    assert.strictEqual(data.fileName, 'Relatorio_Diario_Armazem_2026-11-06.pdf');

    const doc = exportBoletimDiarioPDF(data);
    const pdfText = extractPdfStreamText(doc);
    assert.ok(pdfText.includes('BOLETIM DIÁRIO'), 'PDF diário deve ter o título BOLETIM DIÁRIO');
    assert.ok(pdfText.includes('DATA DE REFERÊNCIA'), 'PDF diário deve indicar DATA DE REFERÊNCIA');
    assert.ok(pdfText.includes('06/11/2026'), 'PDF diário deve ter a data formatada 06/11/2026');
  });

  it('9. Modalidade B — Deve gerar o PDF por período com título BOLETIM DE MOVIMENTAÇÃO POR PERÍODO e cabeçalho dinâmico', () => {
    const startDate = '2026-11-01';
    const endDate = '2026-11-07';
    const entries: ProductionEntry[] = [
      {
        id: 'p1',
        data: '2026-11-02',
        setor: 'RECEBIMENTO',
        atividade: 'RECEBIMENTO',
        tipoOperacao: 'PROPRIO',
        qtddSacas: 500,
        horasProducao: '05:00',
        horasSemProducao: '00:00',
        numColab: 2
      },
      {
        id: 'p2',
        data: '2026-11-05',
        setor: 'EXPEDIÇÃO',
        atividade: 'EXPEDIÇÃO (EMBARQUE)',
        tipoOperacao: 'TERCEIRO',
        clienteTerceiro: 'Fazenda Santa Maria',
        numGuia: 'GUIA-8801',
        qtddSacas: 300,
        horasProducao: '03:00',
        horasSemProducao: '00:00',
        numColab: 2
      }
    ];

    const data = prepareBoletimDiarioData(entries, startDate, undefined, 'periodo', startDate, endDate);
    assert.strictEqual(data.reportTitle, 'BOLETIM DE MOVIMENTAÇÃO POR PERÍODO');
    assert.strictEqual(data.badgeLabel, 'PERÍODO DE REFERÊNCIA');
    assert.strictEqual(data.badgeValue, '01/11/2026 a 07/11/2026');
    assert.strictEqual(data.fileName, 'Boletim_Movimentacao_Periodo_2026-11-01_a_2026-11-07.pdf');
    assert.strictEqual(data.totalDia, 800, 'Total do período deve ser 800 sacas');
    assert.strictEqual(data.totalDiaKg, 48000, 'Total em kg deve ser 48.000 kg (800 * 60)');
    assert.strictEqual(data.volumeProprioDia, 500, 'Volume próprio deve ser 500 sacas');
    assert.strictEqual(data.volumeProprioDiaKg, 30000, 'Volume próprio kg deve ser 30.000 kg');
    assert.strictEqual(data.volumeTerceiroDia, 300, 'Volume terceiros deve ser 300 sacas');
    assert.strictEqual(data.volumeTerceiroDiaKg, 18000, 'Volume terceiros kg deve ser 18.000 kg');

    const doc = exportBoletimDiarioPDF(data);
    const pdfText = extractPdfStreamText(doc);
    assert.ok(pdfText.includes('BOLETIM DE MOVIMENTAÇÃO POR PERÍODO'), 'PDF deve ter o título de período');
    assert.ok(pdfText.includes('PERÍODO DE REFERÊNCIA'), 'PDF deve ter o badge de PERÍODO DE REFERÊNCIA');
    assert.ok(pdfText.includes('01/11/2026 a 07/11/2026'), 'PDF deve conter o intervalo formatado no cabeçalho');
    assert.ok(pdfText.includes('MOVIMENTAÇÃO CAPRICÓRNIO COFFEES (OPERAÇÃO PRÓPRIA)'), 'Deve conter a subseção 1.1 própria');
    assert.ok(pdfText.includes('MOVIMENTAÇÃO DE TERCEIROS (PRESTAÇÃO DE SERVIÇOS'), 'Deve conter a seção 5 de terceiros');
    assert.ok(pdfText.includes('Fazenda Santa Maria'), 'Deve discriminar o parceiro Fazenda Santa Maria');
  });

  it('10. Deve suportar período entre meses distintos (ex: 25/10/2026 a 10/11/2026) acumulando entradas de ambos os meses', () => {
    const startDate = '2026-10-25';
    const endDate = '2026-11-10';
    const entries: ProductionEntry[] = [
      {
        id: 'out-1',
        data: '2026-10-27',
        setor: 'REBENEFÍCIO',
        atividade: 'REBENEFÍCIO (PRODUÇÃO)',
        tipoOperacao: 'PROPRIO',
        qtddSacas: 350,
        horasProducao: '03:30',
        horasSemProducao: '00:30',
        numColab: 3
      },
      {
        id: 'nov-1',
        data: '2026-11-03',
        setor: 'REBENEFÍCIO',
        atividade: 'REBENEFÍCIO (PRODUÇÃO)',
        tipoOperacao: 'PROPRIO',
        qtddSacas: 450,
        horasProducao: '04:30',
        horasSemProducao: '00:30',
        numColab: 3
      },
      {
        id: 'fora-periodo',
        data: '2026-10-15',
        setor: 'REBENEFÍCIO',
        atividade: 'REBENEFÍCIO (PRODUÇÃO)',
        tipoOperacao: 'PROPRIO',
        qtddSacas: 999,
        horasProducao: '08:00',
        horasSemProducao: '00:00',
        numColab: 3
      }
    ];

    const data = prepareBoletimDiarioData(entries, startDate, undefined, 'periodo', startDate, endDate);
    assert.strictEqual(data.totalDia, 800, 'Deve somar exatamente as 350 de out e 450 de nov (800 sc), ignorando entradas fora do período');
    assert.strictEqual(data.totalDiaKg, 48000, 'Total em kg deve ser 48.000 kg');
    assert.strictEqual(data.badgeValue, '25/10/2026 a 10/11/2026');

    const doc = exportBoletimDiarioPDF(data);
    const pdfText = extractPdfStreamText(doc);
    assert.ok(pdfText.includes('25/10/2026 a 10/11/2026'), 'PDF deve exibir o período entre meses distintos');
    assert.ok(!pdfText.includes('999'), 'Não deve conter o volume da data fora do período');
  });

  it('11. Deve gerar relatório por período com volume zero sem erros de formatação', () => {
    const startDate = '2026-12-01';
    const endDate = '2026-12-15';
    const entries: ProductionEntry[] = [];

    const data = prepareBoletimDiarioData(entries, startDate, undefined, 'periodo', startDate, endDate);
    assert.strictEqual(data.totalDia, 0);
    assert.strictEqual(data.totalDiaKg, 0);
    assert.strictEqual(data.volumeProprioDia, 0);
    assert.strictEqual(data.volumeTerceiroDia, 0);

    const doc = exportBoletimDiarioPDF(data);
    const pdfText = extractPdfStreamText(doc);
    assert.ok(pdfText.includes('BOLETIM DE MOVIMENTAÇÃO POR PERÍODO'));
    assert.ok(pdfText.includes('01/12/2026 a 15/12/2026'));
    assert.ok(pdfText.includes('SEM APONTAMENTOS'));
  });

  it('12. Consistência matemática estrita: Total Consolidado === Capricórnio + Terceiros em sacas e kg', () => {
    const startDate = '2026-11-01';
    const endDate = '2026-11-05';
    const entries: ProductionEntry[] = [
      {
        id: 'c1',
        data: '2026-11-01',
        setor: 'RECEBIMENTO',
        atividade: 'RECEBIMENTO',
        tipoOperacao: 'PROPRIO',
        qtddSacas: 1250,
        horasProducao: '07:00',
        horasSemProducao: '01:00',
        numColab: 4
      },
      {
        id: 'c2',
        data: '2026-11-02',
        setor: 'REBENEFÍCIO',
        atividade: 'REBENEFÍCIO (PRODUÇÃO)',
        tipoOperacao: 'PROPRIO',
        qtddSacas: 750,
        horasProducao: '06:00',
        horasSemProducao: '01:00',
        numColab: 3
      },
      {
        id: 't1',
        data: '2026-11-03',
        setor: 'EMBALAGEM',
        atividade: 'EMBALAGEM (STICKERS / VDP)',
        tipoOperacao: 'TERCEIRO',
        clienteTerceiro: 'Cooperativa dos Cafeicultores',
        numGuia: 'G-101',
        qtddSacas: 420,
        horasProducao: '04:00',
        horasSemProducao: '00:30',
        numColab: 2
      },
      {
        id: 't2',
        data: '2026-11-04',
        setor: 'EXPEDIÇÃO',
        atividade: 'EXPEDIÇÃO (EMBARQUE)',
        tipoOperacao: 'TERCEIRO',
        clienteTerceiro: 'Cafés Especiais do Cerrado',
        numGuia: 'G-102',
        qtddSacas: 580,
        horasProducao: '05:00',
        horasSemProducao: '01:00',
        numColab: 3
      }
    ];

    const data = prepareBoletimDiarioData(entries, startDate, undefined, 'periodo', startDate, endDate);

    // Consistência estrita em sacas
    assert.strictEqual(data.volumeProprioDia, 2000, 'Volume Capricórnio deve ser 1250 + 750 = 2000 sc');
    assert.strictEqual(data.volumeTerceiroDia, 1000, 'Volume Terceiros deve ser 420 + 580 = 1000 sc');
    assert.strictEqual(data.totalDia, 3000, 'Total consolidado deve ser 2000 + 1000 = 3000 sc');
    assert.strictEqual(data.totalDia, data.volumeProprioDia + data.volumeTerceiroDia, 'Total Consolidado === Capricórnio + Terceiros (sc)');

    // Consistência estrita em kg (1 saca = 60 kg)
    assert.strictEqual(data.volumeProprioDiaKg, 120000, 'Volume Capricórnio em kg deve ser 120.000 kg');
    assert.strictEqual(data.volumeTerceiroDiaKg, 60000, 'Volume Terceiros em kg deve ser 60.000 kg');
    assert.strictEqual(data.totalDiaKg, 180000, 'Total consolidado em kg deve ser 180.000 kg');
    assert.strictEqual(data.totalDiaKg, data.volumeProprioDiaKg + data.volumeTerceiroDiaKg, 'Total Consolidado === Capricórnio + Terceiros (kg)');

    const doc = exportBoletimDiarioPDF(data);
    const pdfText = extractPdfStreamText(doc);

    // Validar presença de sacas e kg em ambas as seções
    assert.ok(pdfText.includes('VOLUME (SC)'), 'Deve conter cabeçalho VOLUME (SC)');
    assert.ok(pdfText.includes('PESO (KG)'), 'Deve conter cabeçalho PESO (KG)');
    assert.ok(pdfText.includes('Cooperativa dos Cafeicultores'), 'Deve listar parceiro Cooperativa');
    assert.ok(pdfText.includes('Cafés Especiais do Cerrado'), 'Deve listar parceiro Cerrado');
  });

});
