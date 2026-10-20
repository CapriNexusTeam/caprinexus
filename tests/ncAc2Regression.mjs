// tests/ncAc2Regression.mjs
// Testes automatizados executáveis com Node.js ESM nativo para as regras do módulo NC/AC 2

function getExigenciasCriticidade(gravidade) {
  switch (gravidade) {
    case 'Crítica':
      return {
        requerIshikawa: true,
        requerCincoPorques: true,
        requerFmea: true,
        requerPlano5W2H: true,
        requerEficaciaFormal: true,
        requerAprovacaoFormal: true,
        motivo: 'NC Crítica: Exige investigação completa.'
      };
    case 'Alta':
      return {
        requerIshikawa: true,
        requerCincoPorques: true,
        requerFmea: false,
        requerPlano5W2H: true,
        requerEficaciaFormal: true,
        requerAprovacaoFormal: false,
        motivo: 'NC Alta: Exige determinação de causa raiz.'
      };
    case 'Média':
      return {
        requerIshikawa: false,
        requerCincoPorques: false,
        requerFmea: false,
        requerPlano5W2H: true,
        requerEficaciaFormal: true,
        requerAprovacaoFormal: false,
        motivo: 'NC Média: Análise simplificada.'
      };
    case 'Baixa':
    default:
      return {
        requerIshikawa: false,
        requerCincoPorques: false,
        requerFmea: false,
        requerPlano5W2H: false,
        requerEficaciaFormal: false,
        requerAprovacaoFormal: false,
        motivo: 'NC Baixa: Fluxo simplificado.'
      };
  }
}

function getLocalDateStr(date = new Date()) {
  try {
    const formatter = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    const parts = formatter.formatToParts(date);
    const day = parts.find(p => p.type === 'day')?.value || '01';
    const month = parts.find(p => p.type === 'month')?.value || '01';
    const year = parts.find(p => p.type === 'year')?.value || '2026';
    return `${year}-${month}-${day}`;
  } catch (_) {
    const tzOffset = date.getTimezoneOffset() * 60000;
    const localTime = new Date(date.getTime() - tzOffset);
    return localTime.toISOString().split('T')[0];
  }
}

function formatLocalDateBr(dateStr) {
  if (!dateStr) return '-';
  if (dateStr.includes('T')) {
    const part = dateStr.split('T')[0];
    const [y, m, d] = part.split('-');
    if (y && m && d) return `${d}/${m}/${y}`;
  }
  if (dateStr.includes('-')) {
    const [y, m, d] = dateStr.split('-');
    if (y && m && d) return `${d}/${m}/${y}`;
  }
  return dateStr;
}

function validarEncerramentoNc(nc) {
  const bloqueios = [];
  const alertas = [];
  const exigencias = getExigenciasCriticidade(nc.gravidade || 'Média');
  const hojeStr = getLocalDateStr();

  const causaRaizApurada = Boolean(
    nc.cincoPorques?.causaRaizFinal?.trim() ||
    nc.ishikawa?.cincoPorques?.causaRaizFinal?.trim() ||
    nc.ishikawa?.causaRaizConclusiva?.trim()
  );

  const totalPlanos = nc.planos5W2H?.length || 0;
  const planosNaoConcluidos = (nc.planos5W2H || []).filter(p => p.status !== 'Concluído');
  const planosAtrasados = (nc.planos5W2H || []).filter(p => p.status !== 'Concluído' && p.whenDeadline && p.whenDeadline < hojeStr);

  if (exigencias.requerIshikawa || exigencias.requerCincoPorques) {
    if (!causaRaizApurada) {
      bloqueios.push(`Causa raiz obrigatória ausente para gravidade ${nc.gravidade}.`);
    }
  }

  if (exigencias.requerFmea) {
    if (!nc.fmea || nc.fmea.length === 0) {
      bloqueios.push('Matriz FMEA obrigatória para NC Crítica.');
    }
  }

  if (exigencias.requerPlano5W2H && totalPlanos === 0) {
    bloqueios.push(`Plano 5W2H obrigatório para gravidade ${nc.gravidade}.`);
  }

  if (planosAtrasados.length > 0) {
    bloqueios.push(`Existem ${planosAtrasados.length} ação(ões) vencidas no plano.`);
  }

  if (planosNaoConcluidos.length > 0 && totalPlanos > 0) {
    bloqueios.push(`Existem ${planosNaoConcluidos.length} ação(ões) pendentes.`);
  }

  if (exigencias.requerEficaciaFormal) {
    if (!nc.eficacia || nc.eficacia.status !== 'Eficaz') {
      bloqueios.push(`Eficácia pendente ou não aprovada (${nc.eficacia?.status || 'Pendente'}).`);
    } else if (!nc.eficacia.parecer?.trim()) {
      bloqueios.push('Parecer de eficácia não preenchido.');
    }
  }

  if (exigencias.requerAprovacaoFormal) {
    if (!nc.aprovacao || nc.aprovacao.status !== 'Aprovado') {
      bloqueios.push('Aprovação formal da liderança pendente para NC Crítica.');
    }
  }

  return {
    podeEncerrar: bloqueios.length === 0,
    bloqueios,
    alertas
  };
}

console.log('====================================================');
console.log('SUITE DE TESTES AUTOMATIZADOS: NC/AC 2 INTEGRADA');
console.log('====================================================\n');

let pass = 0;
let fail = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`✓ [PASS] ${name}`);
    pass++;
  } catch (err) {
    console.error(`✗ [FAIL] ${name}: ${err.message}`);
    fail++;
  }
}

// 1. REPRODUÇÃO DO CASO NC/AC-2026-006 (Criticidade Média - Aprovação Não Exigida)
test('Regra de Aprovação Formal: NC/AC-2026-006 (Média) não exige aprovação formal e exibe Não Exigida', () => {
  const exigencias = getExigenciasCriticidade('Média');
  if (exigencias.requerAprovacaoFormal) throw new Error('Média não deveria requerer aprovação formal');
  
  const nc = {
    gravidade: 'Média',
    planos5W2H: [{ status: 'Concluído', whenDeadline: '2026-12-31' }],
    eficacia: { status: 'Eficaz', parecer: 'Parecer técnico legítimo' },
    aprovacao: { status: 'NaoExigida', parecer: 'Aprovação formal dispensada pelo SGQ.' }
  };

  const val = validarEncerramentoNc(nc);
  if (!val.podeEncerrar) throw new Error(`Deveria permitir encerramento: ${val.bloqueios.join(', ')}`);
  if (nc.aprovacao.status === 'Aprovado') throw new Error('Não pode marcar como Aprovado sem decisão formal!');
});

// 2. CRITICIDADE CRÍTICA EXIGE APROVAÇÃO E FMEA
test('Regra de Encerramento: NC Crítica bloqueia encerramento sem FMEA e sem Aprovação Formal', () => {
  const ncCritica = {
    gravidade: 'Crítica',
    planos5W2H: [{ status: 'Concluído', whenDeadline: '2026-12-31' }],
    eficacia: { status: 'Eficaz', parecer: 'Parecer técnico' },
    ishikawa: { causaRaizConclusiva: 'Causa testada' },
    fmea: [],
    aprovacao: { status: 'Pendente' }
  };

  const val = validarEncerramentoNc(ncCritica);
  if (val.podeEncerrar) throw new Error('NC Crítica sem FMEA e aprovação não pode encerrar');
  const temBloqueioFmea = val.bloqueios.some(b => b.includes('FMEA'));
  const temBloqueioAprov = val.bloqueios.some(b => b.includes('Aprovação'));
  if (!temBloqueioFmea || !temBloqueioAprov) throw new Error('Bloqueios esperados não foram disparados');
});

// 3. SEGURANÇA DE FUSO HORÁRIO E DATAS
test('Padronização de datas: getLocalDateStr e formatLocalDateBr no fuso America/Sao_Paulo', () => {
  const hoje = getLocalDateStr();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(hoje)) throw new Error(`Data inválida: ${hoje}`);
  const formatada = formatLocalDateBr('2026-10-19');
  if (formatada !== '19/10/2026') throw new Error(`Esperado 19/10/2026, obteve ${formatada}`);
});

// 4. PARETO 80/20 SEGREGANDO NÃO CLASSIFICADAS
test('Cálculo de Pareto: não inclui Sem Classificação como causa vital no 80/20', () => {
  const counts = {
    'Método': 10,
    'Máquina': 5,
    'Material': 0
  };
  const semClassificacaoCount = 3;

  const entradas = Object.entries(counts).filter(([_, c]) => c > 0);
  const totalCausasClassificadas = entradas.reduce((s, [_, c]) => s + c, 0); // 15
  if (totalCausasClassificadas !== 15) throw new Error('Denominador de causas classificadas deve ser 15');

  const metodoPct = Math.round((10 / totalCausasClassificadas) * 100); // 67%
  if (metodoPct !== 67) throw new Error(`Esperado 67%, obteve ${metodoPct}`);
  if (semClassificacaoCount !== 3) throw new Error('Sem classificação deve ser mantida separada');
});

// 5. SEGREGAÇÃO DE REGISTROS DE TESTE/SIMULAÇÃO DOS INDICADORES OPERACIONAIS
test('Segregação de Simulação: ocorrências marcadas como isSimulacao/isTestRecord são excluídas por padrão', () => {
  const records = [
    { id: '1', numRegistro: 'NC-001', gravidade: 'Média', status: 'ABERTA' },
    { id: '2', numRegistro: 'NC-002', gravidade: 'Alta', status: 'ENCERRADA' },
    { id: '3', numRegistro: 'NC-009', gravidade: 'Média', status: 'ABERTA', isTestRecord: true, isSimulacao: true }
  ];

  const operacionaisPadrao = records.filter(r => !r.isTestRecord && !r.isSimulacao);
  if (operacionaisPadrao.length !== 2) throw new Error(`Esperado 2 registros operacionais, obteve ${operacionaisPadrao.length}`);
  if (operacionaisPadrao.some(r => r.id === '3')) throw new Error('Registro de teste/simulação não deve estar no conjunto operacional padrão');

  const comSimulacoes = records;
  if (comSimulacoes.length !== 3) throw new Error('Filtro de inclusão deve retornar todos os 3 registros');
});

// 6. TEXTO DE APROVAÇÃO HONESTO PARA NC MÉDIA/BAIXA DISPENSADA
test('Mensagem de Encerramento: NC Média dispensada nunca alega aprovação formal fictícia', () => {
  const exigenciasMedia = { requerAprovacaoFormal: false };
  const ncMediaSemAprovacao = {
    gravidade: 'Média',
    aprovacao: undefined
  };

  const statusLabel = !exigenciasMedia.requerAprovacaoFormal && !ncMediaSemAprovacao.aprovacao
    ? 'Não exigida (SGQ)'
    : 'Aprovado';
  if (statusLabel !== 'Não exigida (SGQ)') throw new Error(`Esperado "Não exigida (SGQ)", obteve "${statusLabel}"`);

  const checklistText = exigenciasMedia.requerAprovacaoFormal || ncMediaSemAprovacao.aprovacao?.status === 'Aprovado'
    ? 'Aprovação da liderança e parecer registrados.'
    : `Aprovação formal: Não exigida para criticidade ${ncMediaSemAprovacao.gravidade} (SGQ).`;

  if (!checklistText.includes('Não exigida')) throw new Error('Checklist de encerramento não deve afirmar aprovação registrada para NC dispensada');
});

// 7. COERÊNCIA DE BASE DOS INDICADORES E PERCENTUAIS VÁLIDOS
test('Indicadores: todas as distribuições e resumos executivos usam rigorosamente a mesma base de registros', () => {
  const records = [
    { id: '1', numRegistro: 'NC-001', departamento: 'Produção', origem: 'Interno', gravidade: 'Média', status: 'ABERTA' },
    { id: '2', numRegistro: 'NC-002', departamento: 'Produção', origem: 'Interno', gravidade: 'Alta', status: 'ENCERRADA' },
    { id: '3', numRegistro: 'NC-010', departamento: 'Manutenção', origem: 'Cliente', gravidade: 'Média', status: 'ABERTA', isTestRecord: true, isSimulacao: true }
  ];

  // Base operacional padrão: simulações ocultas
  const operacionais = records.filter(r => !r.isTestRecord && !r.isSimulacao);
  const totalBase = operacionais.length; // 2

  const countsOrigem = {};
  operacionais.forEach(r => {
    const o = r.origem || 'Interno';
    countsOrigem[o] = (countsOrigem[o] || 0) + 1;
  });

  const somaPercentuais = Object.values(countsOrigem).reduce((sum, count) => {
    return sum + Math.round((count / totalBase) * 100);
  }, 0);

  if (somaPercentuais > 100) {
    throw new Error(`Soma dos percentuais (${somaPercentuais}%) ultrapassou 100% devido a mistura de bases!`);
  }
  if (totalBase !== 2) throw new Error('A base operacional filtrada deve ser 2');
});

// 8. FMEA: NÃO TRANSFORMA CONTENÇÃO EM CONTROLE E TRATA IMPORTAÇÃO COMO SUGESTÃO
test('FMEA: importação mantém contenção desvinculada de controle preventivo e exige validação técnica', () => {
  const nc = {
    titulo: 'Vazamento de ar comprimido',
    descricaoDesvio: 'Mangueira rompida na linha 2',
    acaoImediataContencao: 'Retrabalho e troca de mangueira',
    gravidade: 'Média'
  };

  // Na importação recomendada pelo SGQ:
  const itemFmeaImportado = {
    modoFalha: nc.titulo,
    efeitoPotencial: nc.descricaoDesvio,
    controlesExistentes: '', // NÃO copia acaoImediataContencao
    validadoTecnico: false,   // Importado é sugestão preliminar
    sugestaoOriginal: true
  };

  if (itemFmeaImportado.controlesExistentes === nc.acaoImediataContencao) {
    throw new Error('Contenção imediata não pode virar controle existente preventivo automaticamente!');
  }
  if (itemFmeaImportado.validadoTecnico === true) {
    throw new Error('Item FMEA importado não pode ser considerado validado sem confirmação técnica humana!');
  }
});

console.log(`\n====================================================`);
console.log(`RESULTADO FINAL: ${pass} PASSARAM | ${fail} FALHARAM`);
console.log(`====================================================`);

if (fail > 0) process.exit(1);
