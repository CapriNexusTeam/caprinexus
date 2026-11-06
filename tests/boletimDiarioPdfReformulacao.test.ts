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

  it('6. Deve incluir todos os 4 gráficos da tela na seção oficial ANÁLISE GRÁFICA', () => {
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

    // 1. Seção oficial ANÁLISE GRÁFICA presente
    assert.ok(pdfText.includes('ANÁLISE GRÁFICA'), 'Deve conter a seção oficial ANÁLISE GRÁFICA');

    // 2. Gráfico 1: Volume de Movimentação do Dia
    assert.ok(pdfText.includes('VOLUME DE MOVIMENTAÇÃO DO DIA'), 'Deve conter o Gráfico 1 de Volume do Dia');
    assert.ok(pdfText.includes('Referente à Seção 1'), 'Gráfico 1 deve referenciar a Seção 1');
    assert.ok(pdfText.includes('Total: 3.080 sc'), 'Gráfico 1 deve exibir o total correto do dia (1200+850+80+950 = 3080 sc)');

    // 3. Gráfico 2: Pódio da Semana: Volume por Setor
    assert.ok(pdfText.includes('PÓDIO DA SEMANA: VOLUME POR SETOR (SC)'), 'Deve conter o Gráfico 2 do Pódio Semanal');
    assert.ok(pdfText.includes('Referente à Seção 2'), 'Gráfico 2 deve referenciar a Seção 2');
    assert.ok(pdfText.includes('Repasse (< 0)'), 'Gráfico 2 deve conter a legenda de Repasse negativo');

    // 4. Gráfico 3: Rebenefício: Produção vs Repasse vs Meta Diária
    assert.ok(pdfText.includes('REBENEFÍCIO: PRODUÇÃO VS REPASSE VS META DIÁRIA'), 'Deve conter o Gráfico 3 de Rebenefício');
    assert.ok(pdfText.includes('Referente à Seção 3'), 'Gráfico 3 deve referenciar a Seção 3');
    assert.ok(pdfText.includes('Produção Líquida'), 'Gráfico 3 deve ter legenda de Produção Líquida');
    assert.ok(pdfText.includes('Repasse / Retrabalho'), 'Gráfico 3 deve ter legenda de Repasse / Retrabalho');
    assert.ok(pdfText.includes('Meta Diária'), 'Gráfico 3 deve ter legenda de Meta Diária');

    // 5. Gráfico 4: Comparativo Operacional: Capricórnio vs Terceiros
    assert.ok(pdfText.includes('COMPARATIVO OPERACIONAL: CAPRICÓRNIO VS TERCEIROS (SACAS)'), 'Deve conter o Gráfico 4 de Comparativo de Titularidade');
    assert.ok(pdfText.includes('Referente à Seção 4'), 'Gráfico 4 deve referenciar a Seção 4');
    assert.ok(pdfText.includes('CAPRICÓRNIO COFFEES (OPERAÇÃO PRÓPRIA)'), 'Gráfico 4 deve ter painel analítico de Capricórnio');
    assert.ok(pdfText.includes('PRESTAÇÃO A TERCEIROS'), 'Gráfico 4 deve ter painel analítico de Terceiros');
    assert.ok(pdfText.includes('Jan') && pdfText.includes('Dez'), 'Gráfico 4 deve apresentar os meses de Janeiro a Dezembro');

    // Paginação e rodapé em todas as páginas incluindo gráficos
    const totalPages = doc.internal.getNumberOfPages();
    assert.ok(totalPages >= 4, `Documento com gráficos deve ter no mínimo 4 páginas (teve ${totalPages})`);
    assert.ok(pdfText.includes(`Página ${totalPages} de ${totalPages}`), `Última página (${totalPages}) deve possuir rodapé numerado`);
  });

  it('7. Deve gerar gráficos consistentes e sem erro em dias com volume zero (sem apontamentos)', () => {
    const selectedDate = '2026-11-06';
    const data = prepareBoletimDiarioData([], selectedDate);
    const doc = exportBoletimDiarioPDF(data);
    const pdfText = extractPdfStreamText(doc);

    // Validação de presença de todos os gráficos mesmo com 0 sacas
    assert.ok(pdfText.includes('ANÁLISE GRÁFICA'), 'Deve conter ANÁLISE GRÁFICA em dia vazio');
    assert.ok(pdfText.includes('VOLUME DE MOVIMENTAÇÃO DO DIA'), 'Deve conter Gráfico 1');
    assert.ok(pdfText.includes('PÓDIO DA SEMANA: VOLUME POR SETOR (SC)'), 'Deve conter Gráfico 2');
    assert.ok(pdfText.includes('REBENEFÍCIO: PRODUÇÃO VS REPASSE VS META DIÁRIA'), 'Deve conter Gráfico 3');
    assert.ok(pdfText.includes('COMPARATIVO OPERACIONAL: CAPRICÓRNIO VS TERCEIROS (SACAS)'), 'Deve conter Gráfico 4');
    assert.ok(pdfText.includes('Total: 0 sc'), 'Deve indicar Total: 0 sc no gráfico');

    const totalPages = doc.internal.getNumberOfPages();
    assert.ok(totalPages >= 3, `Documento deve ter páginas completas para tabelas e gráficos (teve ${totalPages})`);
  });

});
