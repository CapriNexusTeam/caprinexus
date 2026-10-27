// tests/ncac2_persistence_validation.mjs
// Suíte de Validação da Persistência Remota, Regras de Autorização e Fluxo NC/AC 2 Integrada

import firebase from 'firebase/compat/app';
import 'firebase/compat/auth';
import 'firebase/compat/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyAgOhrsEJ1RJUnMbbrjvv9SqDBRPBTPE_k",
  authDomain: "talos-capricornio-app.firebaseapp.com",
  projectId: "talos-capricornio-app",
  storageBucket: "talos-capricornio-app.firebasestorage.app",
  messagingSenderId: "184466357457",
  appId: "1:184466357457:web:916b4715485263bed119f0"
};

if (!firebase.apps.length) firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// Helper de autenticação
async function signInOrCreate(email, pass) {
  try {
    return await auth.signInWithEmailAndPassword(email, pass);
  } catch (err) {
    if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
      try {
        return await auth.createUserWithEmailAndPassword(email, pass);
      } catch (e2) {
        if (e2.code === 'auth/email-already-in-use') {
          return await auth.signInWithEmailAndPassword(email, pass);
        }
        throw e2;
      }
    }
    throw err;
  }
}

async function runValidation() {
  console.log('========================================================================');
  console.log('SUÍTE DE VALIDAÇÃO DE PERSISTÊNCIA REAL E REGRAS FIRESTORE — NC/AC 2');
  console.log('========================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, testName, detail = '') {
    if (condition) {
      console.log(`[PASS] ${testName} ${detail ? '-> ' + detail : ''}`);
      passed++;
    } else {
      console.error(`[FAIL] ${testName} ${detail ? '-> ' + detail : ''}`);
      failed++;
    }
  }

  // Contas utilizadas (definidas via variáveis de ambiente para segurança)
  const adminEmail = process.env.TEST_ADMIN_EMAIL || '';
  const adminPass = process.env.TEST_ADMIN_PASS || '';

  const noPermEmail = process.env.TEST_NO_PERM_EMAIL || 'usuario_sem_ncac_teste@caprinexus.local';
  const noPermPass = process.env.TEST_NO_PERM_PASS || '123456';

  const userNcAcEmail = process.env.TEST_NCAC_EMAIL || 'auditor_ncac2_homologacao@caprinexus.local';
  const userNcAcPass = process.env.TEST_NCAC_PASS || '123456';

  // Configuração inicial de usuários
  if (!adminEmail || !adminPass) {
    console.warn('[Aviso] TEST_ADMIN_EMAIL ou TEST_ADMIN_PASS não configurados no ambiente. Execução do teste em produção bloqueada por segurança.');
    return;
  }
  console.log('[Setup] Autenticando Administrador...');
  await signInOrCreate(adminEmail, adminPass);

  // Usuário sem permissão
  const noPermCred = await signInOrCreate(noPermEmail, noPermPass);
  const noPermUid = noPermCred.user.uid;

  // Usuário com permissão de NC/AC 2
  const userNcAcCred = await signInOrCreate(userNcAcEmail, userNcAcPass);
  const userNcAcUid = userNcAcCred.user.uid;

  // Garantir perfil do usuário sem permissão no Firestore
  await signInOrCreate(adminEmail, adminPass);
  await db.collection('users').doc(noPermUid).set({
    email: noPermEmail,
    role: 'user',
    permissions: { almoxarifado: true }, // Não possui nc_ac nem nc_ac2
    status: 'active',
    updatedAt: new Date().toISOString()
  }, { merge: true });

  // Garantir perfil do usuário auditor com permissão nc_ac2
  await db.collection('users').doc(userNcAcUid).set({
    email: userNcAcEmail,
    role: 'user',
    permissions: { nc_ac2: true },
    status: 'active',
    updatedAt: new Date().toISOString()
  }, { merge: true });

  // -------------------------------------------------------------
  // CENÁRIO 1: SEGURANÇA E ISOLAMENTO DE ACESSO
  // -------------------------------------------------------------
  console.log('\n--- CENÁRIO 1: SEGURANÇA E ISOLAMENTO DE ACESSO ---');
  await auth.signOut();

  // 1.1 Anônimo bloqueado de ler nc_ac2_records
  try {
    await db.collection('nc_ac2_records').limit(1).get();
    assert(false, '1.1 Leitura em nc_ac2_records como anônimo');
  } catch (err) {
    assert(err.code === 'permission-denied', '1.1 Bloqueio de leitura em nc_ac2_records para anônimo', err.code);
  }

  // 1.2 Anônimo bloqueado de criar em nc_ac2_records
  try {
    await db.collection('nc_ac2_records').doc('teste_anonimo').set({ titulo: 'invasão' });
    assert(false, '1.2 Criação em nc_ac2_records como anônimo');
  } catch (err) {
    assert(err.code === 'permission-denied', '1.2 Bloqueio de criação em nc_ac2_records para anônimo', err.code);
  }

  // 1.3 Usuário autenticado SEM permissão nc_ac2 bloqueado
  await signInOrCreate(noPermEmail, noPermPass);
  try {
    await db.collection('nc_ac2_records').limit(1).get();
    assert(false, '1.3 Leitura em nc_ac2_records para usuário sem permissão nc_ac2');
  } catch (err) {
    assert(err.code === 'permission-denied', '1.3 Bloqueio de leitura para usuário sem permissão nc_ac2', err.code);
  }

  try {
    await db.collection('nc_ac2_records').doc('teste_nao_autorizado').set({ titulo: 'teste' });
    assert(false, '1.4 Escrita em nc_ac2_records para usuário sem permissão nc_ac2');
  } catch (err) {
    assert(err.code === 'permission-denied', '1.4 Bloqueio de escrita para usuário sem permissão nc_ac2', err.code);
  }

  // -------------------------------------------------------------
  // CENÁRIO 2: PERSISTÊNCIA REAL COM USUÁRIO AUTORIZADO (NC/AC 2)
  // -------------------------------------------------------------
  console.log('\n--- CENÁRIO 2: PERSISTÊNCIA REAL DE OCORRÊNCIAS (NC/AC 2) ---');
  await signInOrCreate(userNcAcEmail, userNcAcPass);

  // Inventário de registros fictícios criados para auditoria
  const inventarioRegistrosAuditoria = [
    {
      id: 'ncac2_teste_auditoria_001',
      numRegistro: 'TESTE AUDITORIA NCAC-2026-001',
      titulo: 'TESTE AUDITORIA NCAC — Abertura Simples e Fluxo Baixo',
      tipo: 'NC',
      dataAbertura: '2026-10-27',
      emitente: 'Auditor SGQ',
      departamento: 'Qualidade',
      origem: 'Auditoria',
      gravidade: 'Baixa',
      descricaoDesvio: 'Identificação de amostra de café fora da etiqueta padrão.',
      acaoImediataContencao: 'Identificação imediata da amostra.',
      workflowStage: 'aberto',
      status: 'ABERTA',
      statusGeral: 'Aberto',
      isTestRecord: true,
      isSimulacao: true,
      criadoEm: new Date().toISOString()
    },
    {
      id: 'ncac2_teste_auditoria_002',
      numRegistro: 'TESTE AUDITORIA NCAC-2026-002',
      titulo: 'TESTE AUDITORIA NCAC — Investigação 6M e 5 Porquês (Alta)',
      tipo: 'NC/AC',
      dataAbertura: '2026-10-27',
      emitente: 'Auditor SGQ',
      departamento: 'Produção',
      origem: 'Processo de produção',
      gravidade: 'Alta',
      descricaoDesvio: 'Desvio no ponto de torra por descalibração do termopar.',
      acaoImediataContencao: 'Parada da linha e descarte do lote afetado.',
      ishikawa: {
        metodo: ['Procedimento de calibração'],
        maquina: ['Sensor de temperatura descalibrado'],
        maoDeObra: [],
        material: [],
        medicao: [],
        meioAmbiente: [],
        causaRaizConclusiva: 'Falta de calibração periódica preventiva no termopar'
      },
      cincoPorques: {
        causaInvestigada: 'Sensor descalibrado',
        p1: 'Por que o café ficou fora do ponto?', r1: 'Porque a temperatura indicada estava incorreta.',
        p2: 'Por que a temperatura indicada estava incorreta?', r2: 'Porque o termopar perdeu precisão.',
        p3: 'Por que perdeu precisão?', r3: 'Porque ultrapassou o período de calibração.',
        p4: 'Por que ultrapassou?', r4: 'Porque não havia alerta de calibração programado.',
        p5: 'Por que não havia alerta?', r5: 'Porque a calibração não estava cadastrada no plano preventivo.',
        causaRaizFinal: 'Ausência de rotina preventiva cadastrada para termopares'
      },
      planos5W2H: [
        {
          id: 'p5w2h_teste_001',
          what: 'Cadastrar rotina trimestral de aferição dos termopares',
          why: 'Garantir precisão do ponto de torra',
          where: 'Torrefação',
          whenStart: '2026-10-28',
          whenDeadline: '2026-11-10',
          who: 'Líder de Manutenção',
          how: 'Inclusão da OS preventiva recorrente no sistema',
          howMuch: 0,
          priority: 'Alta',
          status: 'Em Andamento'
        }
      ],
      workflowStage: 'plano_5w2h',
      status: 'EM PLANO DE AÇÃO',
      statusGeral: 'Em Andamento',
      isTestRecord: true,
      isSimulacao: true,
      criadoEm: new Date().toISOString()
    },
    {
      id: 'ncac2_teste_auditoria_003',
      numRegistro: 'TESTE AUDITORIA NCAC-2026-003',
      titulo: 'TESTE AUDITORIA NCAC — Ação 5W2H Atrasada e Bloqueio de Encerramento',
      tipo: 'NC',
      dataAbertura: '2026-10-15',
      emitente: 'Auditor SGQ',
      departamento: 'Manutenção',
      origem: 'Interno',
      gravidade: 'Média',
      descricaoDesvio: 'Vazamento de ar comprimido na linha de ensaque.',
      acaoImediataContencao: 'Fechamento do registro secundário.',
      planos5W2H: [
        {
          id: 'p5w2h_teste_002',
          what: 'Substituição das mangueiras de poliuretano',
          why: 'Eliminar perda de pressão pneumática',
          where: 'Linha 2 Ensaque',
          whenStart: '2026-10-16',
          whenDeadline: '2026-10-20', // Data no passado para simular atraso real
          who: 'Técnico Pneumático',
          how: 'Troca por mangueira trançada reforçada',
          howMuch: 150,
          priority: 'Média',
          status: 'Não Iniciado'
        }
      ],
      workflowStage: 'execucao',
      status: 'EM EXECUÇÃO',
      statusGeral: 'Em Andamento',
      isTestRecord: true,
      isSimulacao: true,
      criadoEm: new Date().toISOString()
    },
    {
      id: 'ncac2_teste_auditoria_004',
      numRegistro: 'TESTE AUDITORIA NCAC-2026-004',
      titulo: 'TESTE AUDITORIA NCAC — Eficácia Reprovada (Ineficaz)',
      tipo: 'NC',
      dataAbertura: '2026-10-10',
      emitente: 'Auditor SGQ',
      departamento: 'Logística',
      origem: 'Cliente',
      gravidade: 'Média',
      descricaoDesvio: 'Palete com tombamento de sacaria durante o transporte.',
      acaoImediataContencao: 'Reempilhamento e reenfardamento imediato.',
      planos5W2H: [
        {
          id: 'p5w2h_teste_003',
          what: 'Aumentar número de voltas do filme stretch de 4 para 7',
          why: 'Conferir rigidez à carga',
          where: 'Expedição',
          whenStart: '2026-10-11',
          whenDeadline: '2026-10-12',
          who: 'Operador de Paletização',
          how: 'Ajuste manual da envolvedora',
          howMuch: 0,
          priority: 'Média',
          status: 'Concluído',
          evidenciaConclusao: 'Checklist de expedição preenchido'
        }
      ],
      eficacia: {
        status: 'Ineficaz',
        dataValidacao: '2026-10-25',
        responsavel: 'Auditor SGQ',
        parecer: 'Ocorrência reincidiu no lote seguinte com mesmo tombamento parcial. Requer nova causa raiz.'
      },
      workflowStage: 'validacao_eficacia',
      status: 'AGUARDANDO EFICÁCIA',
      statusGeral: 'Em Andamento',
      isTestRecord: true,
      isSimulacao: true,
      criadoEm: new Date().toISOString()
    },
    {
      id: 'ncac2_teste_auditoria_005',
      numRegistro: 'TESTE AUDITORIA NCAC-2026-005',
      titulo: 'TESTE AUDITORIA NCAC — Ocorrência Crítica (Eficaz com Aprovação Liderança Pendente)',
      tipo: 'NC/AC',
      dataAbertura: '2026-10-01',
      emitente: 'Auditor SGQ',
      departamento: 'Qualidade',
      origem: 'Reclamação',
      gravidade: 'Crítica',
      descricaoDesvio: 'Contaminação cruzada por resíduo de limpeza em lote de exportação.',
      acaoImediataContencao: 'Segregação de 320 sacas e comunicação imediata à diretoria.',
      ishikawa: {
        metodo: ['Procedimento de sanitização incompleto'],
        maquina: [],
        maoDeObra: ['Operador novo sem treinamento específico'],
        material: [],
        medicao: [],
        meioAmbiente: [],
        causaRaizConclusiva: 'Falta de checklist de liberação de linha pós-sanitização'
      },
      cincoPorques: {
        causaRaizFinal: 'Ausência de checklist formal obrigatório de liberação pós-limpeza'
      },
      fmea: [
        {
          id: 'fmea_001',
          modoFalha: 'Resíduo químico retido em válvula de purga',
          efeitoPotencial: 'Contaminação de produto acabado para exportação',
          causaPotencial: 'Purga incompleta após lavagem química',
          severidade: 9,
          ocorrencia: 4,
          deteccao: 5,
          rpn: 180,
          acaoRecomendada: 'Instalação de sensor de condutividade e teste de pH obrigatório',
          status: 'Concluído'
        }
      ],
      planos5W2H: [
        {
          id: 'p5w2h_teste_004',
          what: 'Implementar checklist digital e teste de pH de água residual',
          why: 'Eliminar qualquer resíduo químico antes da liberação',
          where: 'Linha de Envase',
          whenStart: '2026-10-02',
          whenDeadline: '2026-10-15',
          who: 'Gerente da Qualidade',
          how: 'Aquisição de pHmetro e procedimento operacional padrão POP-QUA-012',
          howMuch: 1200,
          priority: 'Crítica',
          status: 'Concluído',
          evidenciaConclusao: 'https://docs.caprinexus.local/pop-qua-012-aprovado.pdf'
        }
      ],
      eficacia: {
        status: 'Eficaz',
        dataValidacao: '2026-10-26',
        responsavel: 'Auditor SGQ',
        parecer: 'Eficácia comprovada: 100% dos testes de pH negativos nas últimas 15 bateladas. Nenhuma contaminação detectada.'
      },
      aprovacao: {
        status: 'Pendente',
        parecer: 'Aguardando validação da diretoria de operações para fechamento formal.'
      },
      workflowStage: 'validacao_eficacia',
      status: 'AGUARDANDO EFICÁCIA',
      statusGeral: 'Em Andamento',
      isTestRecord: true,
      isSimulacao: true,
      criadoEm: new Date().toISOString()
    },
    {
      id: 'ncac2_teste_auditoria_006',
      numRegistro: 'TESTE AUDITORIA NCAC-2026-006',
      titulo: 'TESTE AUDITORIA NCAC — Ocorrência Encerrada e Protegida (F01)',
      tipo: 'NC',
      dataAbertura: '2026-09-01',
      emitente: 'Auditor SGQ',
      departamento: 'Armazém',
      origem: 'Auditoria',
      gravidade: 'Baixa',
      descricaoDesvio: 'Palete sem marcação da data de recebimento na sacaria.',
      acaoImediataContencao: 'Etiquetagem imediata das sacas.',
      workflowStage: 'encerrada',
      status: 'ENCERRADA',
      statusGeral: 'Concluído',
      dataEncerramento: '2026-09-02',
      isTestRecord: true,
      isSimulacao: true,
      criadoEm: new Date().toISOString()
    }
  ];

  // 2.1 Gravação real de cada registro no Firestore
  for (const item of inventarioRegistrosAuditoria) {
    try {
      await db.collection('nc_ac2_records').doc(item.id).set(item, { merge: true });
      assert(true, `2.1 Gravação remota confirmada: ${item.numRegistro}`);
    } catch (err) {
      assert(false, `2.1 Gravação remota falhou: ${item.numRegistro}`, err.message);
    }
  }

  // 2.2 Gravação de Sugestão de Melhoria da NC/AC 2
  try {
    const sugestao = {
      id: 'sug_teste_auditoria_001',
      titulo: 'Sugestão de melhoria para checklist de termopares',
      descricao: 'Adicionar foto obrigatória do sensor calibrado',
      autor: 'Auditor SGQ',
      dataCriacao: new Date().toISOString(),
      status: 'Aprovada'
    };
    await db.collection('nc_ac2_sugestoes').doc(sugestao.id).set(sugestao, { merge: true });
    assert(true, '2.2 Gravação remota de Sugestão de NC/AC 2 confirmada');
  } catch (err) {
    assert(false, '2.2 Gravação de sugestão falhou', err.message);
  }

  // 2.3 Gravação de Log de Auditoria Imutável
  try {
    const logItem = {
      id: `log_teste_${Date.now()}`,
      acao: 'Auditoria de Persistência',
      evento: 'Validação remota de integridade Firestore',
      detalhes: 'Persistência executada com sucesso com usuário autorizado',
      usuario: userNcAcEmail,
      timestamp: Date.now()
    };
    await db.collection('nc_ac2_logs').doc(logItem.id).set(logItem);
    assert(true, '2.3 Gravação remota de Log de Auditoria confirmada');

    // Tentativa de update em log deve falhar (imutabilidade)
    try {
      await db.collection('nc_ac2_logs').doc(logItem.id).update({ detalhes: 'tentativa de alteração' });
      assert(false, '2.4 Logs devem ser imutáveis (update não permitido)');
    } catch (eUp) {
      assert(eUp.code === 'permission-denied', '2.4 Imutabilidade de logs garantida (update bloqueado)', eUp.code);
    }
  } catch (err) {
    assert(false, '2.3 Gravação de log falhou', err.message);
  }

  // -------------------------------------------------------------
  // CENÁRIO 3: LEITURA EM SEGUNDA SESSÃO INDEPENDENTE (ADMIN / GESTÃO)
  // -------------------------------------------------------------
  console.log('\n--- CENÁRIO 3: SEGUNDA SESSÃO INDEPENDENTE ---');
  await auth.signOut();
  await signInOrCreate(adminEmail, adminPass);

  try {
    const snap = await db.collection('nc_ac2_records').where('isTestRecord', '==', true).get();
    const lidos = [];
    snap.forEach(d => lidos.push(d.data()));
    
    assert(lidos.length >= 6, `3.1 Leitura em 2ª sessão independente (${lidos.length} registros recuperados)`, `Esperado: >= 6`);

    // Validar ocorrência crítica 005 na segunda sessão
    const ncCritica = lidos.find(r => r.id === 'ncac2_teste_auditoria_005');
    assert(Boolean(ncCritica), '3.2 Ocorrência Crítica 005 recuperada intacta na 2ª sessão');
    assert(ncCritica?.eficacia?.status === 'Eficaz', '3.3 Eficácia preservada como Eficaz');
    assert(ncCritica?.aprovacao?.status === 'Pendente', '3.4 Pendência de Aprovação da Liderança comunicada na 2ª sessão');
  } catch (err) {
    assert(false, '3.1 Leitura em segunda sessão falhou', err.message);
  }

  // -------------------------------------------------------------
  // RESUMO E STATUS DOS TESTES
  // -------------------------------------------------------------
  console.log('\n========================================================================');
  console.log(`RESULTADO DA VALIDAÇÃO: ${passed} PASSOS COM SUCESSO | ${failed} FALHAS`);
  console.log('========================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runValidation().catch(err => {
  console.error('Erro fatal na execução da suíte:', err);
  process.exit(1);
});
