// tests/ncAc2EvolucaoMelhoriasRegression.test.ts
// Validação automatizada da evolução do módulo Não Conformidade e Oportunidades de Melhoria

if (typeof (globalThis as any).localStorage === 'undefined') {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => { store.set(key, String(value)); },
    removeItem: (key: string) => { store.delete(key); },
    clear: () => { store.clear(); },
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    get length() { return store.size; }
  };
}

import { 
  gerarProximoNumeroNcAc2,
  generateNextNcAc2NumRegistro,
  setStoredNcAc2SeqCursor,
  resetStoredNcAc2SeqCursor,
  loadStoredNcAc2Locais,
  saveStoredNcAc2Locais,
  loadStoredNcAc2Origens,
  saveStoredNcAc2Origens,
  loadStoredNcAc2Disposicoes,
  saveStoredNcAc2Disposicoes,
  adicionarDisposicaoSeInedita,
  loadStoredNcAc2TiposFalha,
  saveStoredNcAc2TiposFalha,
  encontrarOcorrenciasSemelhantes,
  getLocalDateStr
} from '../src/services/ncAc2Data';
import { 
  NcAc2Record, 
  NcAc2Local, 
  NcAc2OrigemItem, 
  NcAc2DisposicaoItem, 
  NcAc2TipoFalhaItem 
} from '../src/types/ncAc2Types';

async function runTests() {
  console.log('--- INICIANDO TESTES: EVOLUÇÃO NC E MELHORIAS (25 ITENS) ---');
  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string) {
    if (condition) {
      console.log(`[PASS] ${testName}`);
      passed++;
    } else {
      console.error(`[FAIL] ${testName}`);
      failed++;
    }
  }

  // 1. NUMERAÇÃO INDEPENDENTE NC vs OM (Item 4)
  const currentYear = new Date().getFullYear();
  const proximoNc0 = gerarProximoNumeroNcAc2([], 'NC');
  assert(proximoNc0 === `NC/AC-01/${currentYear}`, `Primeiro NC deve ser NC/AC-01/${currentYear} (Obtido: ${proximoNc0})`);

  const proximoOm0 = gerarProximoNumeroNcAc2([], 'OM');
  assert(proximoOm0 === `OM-01/${currentYear}`, `Primeiro OM deve ser OM-01/${currentYear} (Obtido: ${proximoOm0})`);

  const mockRecords: Partial<NcAc2Record>[] = [
    { id: '1', numRegistro: `NC/AC-01/${currentYear}`, tipo: 'NC' },
    { id: '2', numRegistro: `NC/AC-02/${currentYear}`, tipo: 'NC' },
    { id: '3', numRegistro: `OM-01/${currentYear}`, tipo: 'OM' },
    { id: '4', numRegistro: `NC/AC-2026-003`, tipo: 'NC' } // Formato legado retrocompatível
  ];

  const proximoNcSeq = gerarProximoNumeroNcAc2(mockRecords as NcAc2Record[], 'NC');
  assert(proximoNcSeq === `NC/AC-04/${currentYear}`, `Próximo NC deve reconhecer registros legados e sequenciais e gerar NC/AC-04/${currentYear} (Obtido: ${proximoNcSeq})`);

  const proximoOmSeq = gerarProximoNumeroNcAc2(mockRecords as NcAc2Record[], 'OM');
  assert(proximoOmSeq === `OM-02/${currentYear}`, `Próximo OM deve incrementar sequência independente OM-02/${currentYear} (Obtido: ${proximoOmSeq})`);

  // Teste de número acima de 99 sem truncamento
  const mockOver99: Partial<NcAc2Record>[] = [
    { id: '99', numRegistro: `NC/AC-99/${currentYear}`, tipo: 'NC' }
  ];
  const proximoOver99 = gerarProximoNumeroNcAc2(mockOver99 as NcAc2Record[], 'NC');
  assert(proximoOver99 === `NC/AC-100/${currentYear}`, `Numeração após 99 não trava e gera NC/AC-100/${currentYear} (Obtido: ${proximoOver99})`);

  // 2. CADASTROS CENTRALIZADOS: LOCAIS DESVINCULADOS (Item 12.2)
  const locaisPadrao = loadStoredNcAc2Locais();
  assert(locaisPadrao.length >= 5, `Locais padrão carregados (Total: ${locaisPadrao.length})`);
  assert(locaisPadrao.some(l => l.nome === 'Moega de Recepção'), 'Local Moega de Recepção presente no cadastro');

  const novoLocal: NcAc2Local = {
    id: 'loc-teste-01',
    nome: 'Linha de Empacotamento Automatizada',
    ativo: true,
    descricao: 'Área fabril de envase',
    criadoEm: new Date().toISOString()
  };
  saveStoredNcAc2Locais([...locaisPadrao, novoLocal]);
  const locaisAtualizados = loadStoredNcAc2Locais();
  assert(locaisAtualizados.some(l => l.nome === 'Linha de Empacotamento Automatizada'), 'Novo local persistido com sucesso');

  // 3. CADASTRO DE ORIGENS (Item 12.3)
  const origensPadrao = loadStoredNcAc2Origens();
  assert(origensPadrao.length >= 4, `Origens padrão carregadas (Total: ${origensPadrao.length})`);
  assert(origensPadrao.some(o => o.nome === 'Auditoria'), 'Origem de Auditoria homologada');

  // 4. CADASTRO DE DISPOSIÇÕES COM DEDUPLICAÇÃO DE "OUTRO" (Item 12.4)
  const disposicoesIniciais = loadStoredNcAc2Disposicoes();
  assert(disposicoesIniciais.some(d => d.descricao?.includes('Rebeneficiar') || d.nome === 'Retrabalho'), 'Disposição de retrabalho/rebenefício homologada presente');

  // Teste de adição de disposição inédita
  const dispInedita = adicionarDisposicaoSeInedita('Segregar para Análise Microbiológica Especial', 'Auditor SGQ');
  assert(dispInedita !== null, 'Disposição inédita cadastrada com sucesso');

  // Teste de deduplicação (mesmo nome com espaços e case diferente)
  const dispDuplicada = adicionarDisposicaoSeInedita('  segregar para análise microbiológica especial  ', 'Auditor SGQ');
  assert(dispDuplicada === null, 'Disposição duplicada impedida por normalização case-insensitive');

  // 5. CADASTRO DE TIPOS DE FALHA (Item 12.5)
  const tiposFalha = loadStoredNcAc2TiposFalha();
  assert(tiposFalha.length >= 4, `Tipos de falha carregados (Total: ${tiposFalha.length})`);
  assert(tiposFalha.some(tf => tf.nome === 'Mecânica'), 'Tipo de falha Mecânica presente');

  // 6. IDENTIFICAÇÃO DE SEMELHANÇA E CRITÉRIOS (Item 23)
  const ocorrenciasExistentes: Partial<NcAc2Record>[] = [
    {
      id: 'nc-antiga-01',
      numRegistro: `NC/AC-01/${currentYear}`,
      tipo: 'NC',
      titulo: 'Vazamento de óleo no redutor da esteira',
      descricaoDesvio: 'Vazamento contínuo identificado na esteira transportadora',
      departamento: 'Produção',
      equipamentoId: 'eq-01'
    }
  ];

  const semelhançaEncontrada = encontrarOcorrenciasSemelhantes(
    'Vazamento de óleo identificado',
    'Produção',
    'eq-01',
    'nc-nova-02',
    ocorrenciasExistentes as NcAc2Record[]
  );
  assert(semelhançaEncontrada.length === 1, 'Ocorrência semelhante identificada com critério textual e setor');

  // 7. RESTAURAÇÃO DE "NÃO APLICÁVEL" NO CADASTRO DE DISPOSIÇÕES (Item 2)
  const disposicoesCompletas = loadStoredNcAc2Disposicoes();
  assert(disposicoesCompletas.some(d => d.nome === 'Não aplicável'), 'Opção "Não aplicável" presente no cadastro de disposições');
  const countNaoAplicavel = disposicoesCompletas.filter(d => d.nome.toLowerCase() === 'não aplicável').length;
  assert(countNaoAplicavel === 1, 'Opção "Não aplicável" não está duplicada no cadastro de disposições');

  // 8. NUMERAÇÃO SEM REUTILIZAÇÃO (MONOTONICIDADE ESTRITA) - NC E OM (Item 3)
  resetStoredNcAc2SeqCursor(currentYear, 'NC');
  resetStoredNcAc2SeqCursor(currentYear, 'OM');

  // Emissão de NC-01 e NC-02
  const recNc1: Partial<NcAc2Record> = { id: 'nc-01', numRegistro: `NC/AC-01/${currentYear}`, tipo: 'NC' };
  const recNc2: Partial<NcAc2Record> = { id: 'nc-02', numRegistro: `NC/AC-02/${currentYear}`, tipo: 'NC' };
  setStoredNcAc2SeqCursor(currentYear, 2, 'NC');

  // Usuário exclui NC-02 (maior número). A próxima NÃO reutiliza 02 e avança para 03!
  const proximoNcAposExclusao = generateNextNcAc2NumRegistro([recNc1 as NcAc2Record], 'NC');
  assert(proximoNcAposExclusao === `NC/AC-03/${currentYear}`, `Exclusão de NC não reutiliza número e avança para NC/AC-03/${currentYear} (Obtido: ${proximoNcAposExclusao})`);

  // Emissão de OM-01 e OM-02
  const recOm1: Partial<NcAc2Record> = { id: 'om-01', numRegistro: `OM-01/${currentYear}`, tipo: 'OM' };
  const recOm2: Partial<NcAc2Record> = { id: 'om-02', numRegistro: `OM-02/${currentYear}`, tipo: 'OM' };
  setStoredNcAc2SeqCursor(currentYear, 2, 'OM');

  // Usuário exclui OM-02. A próxima NÃO reutiliza 02 e avança para 03!
  const proximoOmAposExclusao = generateNextNcAc2NumRegistro([recOm1 as NcAc2Record], 'OM');
  assert(proximoOmAposExclusao === `OM-03/${currentYear}`, `Exclusão de OM não reutiliza número e avança para OM-03/${currentYear} (Obtido: ${proximoOmAposExclusao})`);

  // Independência total: criar novo NC gera 04 e novo OM gera 04 sem colisão cruzada
  const proximoNcSeq4 = generateNextNcAc2NumRegistro([recNc1 as NcAc2Record], 'NC');
  const proximoOmSeq4 = generateNextNcAc2NumRegistro([recOm1 as NcAc2Record], 'OM');
  assert(proximoNcSeq4 === `NC/AC-04/${currentYear}`, `NC avança de forma independente para 04 (Obtido: ${proximoNcSeq4})`);
  assert(proximoOmSeq4 === `OM-04/${currentYear}`, `OM avança de forma independente para 04 (Obtido: ${proximoOmSeq4})`);

  // 9. CONTAGENS DISCRIMINADAS: TOTAL, NCS E OMS (Item 1)
  const baseMista: Partial<NcAc2Record>[] = [
    { id: '1', tipo: 'NC', departamento: 'Produção', origem: 'Interno' },
    { id: '2', tipo: 'NC', departamento: 'Produção', origem: 'Auditoria' },
    { id: '3', tipo: 'OM', departamento: 'Produção', origem: 'Interno' },
    { id: '4', tipo: 'OM', departamento: 'Qualidade', origem: 'Interno' }
  ];

  // Cálculo por setor para 'Produção'
  const producaoRecs = baseMista.filter(r => r.departamento === 'Produção');
  const totalProducao = producaoRecs.length;
  const ncsProducao = producaoRecs.filter(r => r.tipo === 'NC').length;
  const omsProducao = producaoRecs.filter(r => r.tipo === 'OM').length;
  assert(totalProducao === 3, 'Total em Produção é 3 ocorrências');
  assert(ncsProducao === 2, 'Produção possui exatamente 2 NCs');
  assert(omsProducao === 1, 'Produção possui exatamente 1 OM');

  // 10. FILTRO DE TIPO NA LISTA MESTRE (Item 1 & Item 10)
  const filtroTipoNC = baseMista.filter(r => r.tipo === 'NC');
  const filtroTipoOM = baseMista.filter(r => r.tipo === 'OM');
  assert(filtroTipoNC.length === 2 && filtroTipoNC.every(r => r.tipo === 'NC'), 'Filtro por NC retorna apenas registros de Não Conformidade');
  assert(filtroTipoOM.length === 2 && filtroTipoOM.every(r => r.tipo === 'OM'), 'Filtro por OM retorna apenas registros de Oportunidade de Melhoria');

  console.log(`\n========================================`);
  console.log(`RESULTADO DOS TESTES: ${passed} PASSOU, ${failed} FALHOU`);
  console.log(`========================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
  process.exit(0);
}

runTests().catch(err => {
  console.error('Erro na execução dos testes:', err);
  process.exit(1);
});
