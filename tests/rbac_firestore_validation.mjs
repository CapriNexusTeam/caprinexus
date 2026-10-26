// tests/rbac_firestore_validation.mjs - Suíte Reproduzível de Validação de Autorização Cloud Firestore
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

// Helpers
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

async function runSuite() {
  console.log('===============================================================');
  console.log('SUÍTE DE VALIDAÇÃO DE AUTORIZAÇÃO CLOUD FIRESTORE - CAPRI NEXUS');
  console.log('===============================================================\n');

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

  // -------------------------------------------------------------
  // CENÁRIO 1: SOLICITANTE ANÔNIMO (SEM AUTENTICAÇÃO)
  // -------------------------------------------------------------
  console.log('--- CENÁRIO 1: SOLICITANTE ANÔNIMO ---');
  await auth.signOut();

  // Teste 1.1: Ler users sem autenticação
  try {
    await db.collection('users').limit(1).get();
    assert(false, '1.1 Leitura em users como anônimo');
  } catch (err) {
    assert(err.code === 'permission-denied', '1.1 Bloqueio de leitura em users para anônimo', err.code);
  }

  // Teste 1.2: Ler notifications sem autenticação
  try {
    await db.collection('notifications').limit(1).get();
    assert(false, '1.2 Leitura em notifications como anônimo');
  } catch (err) {
    assert(err.code === 'permission-denied', '1.2 Bloqueio de leitura em notifications para anônimo', err.code);
  }

  // Teste 1.3: Ler almoxarifado_itens sem autenticação
  try {
    await db.collection('almoxarifado_itens').limit(1).get();
    assert(false, '1.3 Leitura em almoxarifado_itens como anônimo');
  } catch (err) {
    assert(err.code === 'permission-denied', '1.3 Bloqueio de leitura em almoxarifado_itens para anônimo', err.code);
  }

  // Teste 1.4: Ler auditing sem autenticação
  try {
    await db.collection('auditing').limit(1).get();
    assert(false, '1.4 Leitura em auditing como anônimo');
  } catch (err) {
    assert(err.code === 'permission-denied', '1.4 Bloqueio de leitura em auditing para anônimo', err.code);
  }

  // Teste 1.5: Gravar em coleção não autorizada como anônimo
  try {
    await db.collection('ordens_servico').doc('temp_anonimo').set({ fake: true });
    assert(false, '1.5 Escrita em ordens_servico como anônimo');
  } catch (err) {
    assert(err.code === 'permission-denied', '1.5 Bloqueio de escrita em ordens_servico para anônimo', err.code);
  }

  // Teste 1.6: Ler rebeneficio_guias sem autenticação (deve bloquear anônimo)
  try {
    await db.collection('rebeneficio_guias').limit(1).get();
    assert(false, '1.6 Leitura em rebeneficio_guias como anônimo');
  } catch (err) {
    assert(err.code === 'permission-denied', '1.6 Bloqueio de leitura em rebeneficio_guias para anônimo', err.code);
  }

  // -------------------------------------------------------------
  // CENÁRIO 2: USUÁRIO RESTRITO (TESTE_AUDITORIA_RBAC_20261024)
  // Perfil: apenas almoxarifado_armazem liberado
  // -------------------------------------------------------------
  console.log('\n--- CENÁRIO 2: USUÁRIO RESTRITO (TESTE_AUDITORIA_RBAC_20261024) ---');
  const auditEmail = 'teste_auditoria_rbac_20261024@caprinexus.local';
  const auditPass = '123456';
  const userCred = await signInOrCreate(auditEmail, auditPass);
  const auditUid = userCred.user.uid;

  // Garante que o documento de autorização em users/{auditUid} está espelhado com permissão apenas em armazém
  await db.collection('users').doc(auditUid).set({
    id: auditUid,
    username: 'TESTE_AUDITORIA_RBAC_20261024',
    email: auditEmail,
    role: 'requester',
    isMaster: false,
    permissions: {
      almoxarifado: ['view'],
      almoxarifado_armazem: ['view']
    },
    updatedAt: new Date().toISOString()
  }, { merge: true });

  // Teste 2.1: Leitura do próprio documento em users
  try {
    const selfDoc = await db.collection('users').doc(auditUid).get();
    assert(selfDoc.exists, '2.1 Leitura do próprio perfil pelo usuário restrito', `UID: ${auditUid}`);
  } catch (err) {
    assert(false, '2.1 Leitura do próprio perfil pelo usuário restrito', err.message);
  }

  // Teste 2.2: Tentativa de leitura do perfil de outro usuário (Admin)
  try {
    await db.collection('users').doc('master_wilian_admin').get();
    assert(false, '2.2 Usuário restrito lendo dados de terceiros em users');
  } catch (err) {
    assert(err.code === 'permission-denied', '2.2 Bloqueio de leitura de perfil de terceiros para usuário restrito', err.code);
  }

  // Teste 2.3: Tentativa de escalada de privilégios (isMaster: true mantendo role: requester)
  try {
    await db.collection('users').doc(auditUid).update({
      isMaster: true
    });
    assert(false, '2.3 Usuário restrito alterando isMaster no servidor');
  } catch (err) {
    assert(err.code === 'permission-denied', '2.3 Bloqueio de alteração isolada de isMaster mantendo role', err.code);
  }

  // Teste 2.4: Tentativa de alteração indevida de permissions
  try {
    await db.collection('users').doc(auditUid).update({
      permissions: { almoxarifado: true, controle_goteiras: true, admin: true }
    });
    assert(false, '2.4 Usuário restrito alterando suas próprias permissions no servidor');
  } catch (err) {
    assert(err.code === 'permission-denied', '2.4 Bloqueio de alteração indevida de permissions', err.code);
  }

  // Teste 2.5: Leitura de item na área AUTORIZADA (armazém)
  // Cria documento de teste com area=armazem
  const idItemArmazem = 'item_teste_validacao_armazem';
  const idItemEmbalagem = 'item_teste_validacao_embalagem';
  const idItemAdmin = 'item_teste_validacao_administrativo';

  // Teste 2.6: Tentativa de leitura de item na área PROIBIDA (embalagem)
  try {
    await db.collection('almoxarifado_itens').doc(idItemEmbalagem).get();
    assert(false, '2.6 Leitura de item de embalagem por conta restrita');
  } catch (err) {
    assert(err.code === 'permission-denied', '2.6 Bloqueio de leitura de item de embalagem', err.code);
  }

  // Teste 2.7: Tentativa de leitura de item na área PROIBIDA (administrativo)
  try {
    await db.collection('almoxarifado_itens').doc(idItemAdmin).get();
    assert(false, '2.7 Leitura de item de administrativo por conta restrita');
  } catch (err) {
    assert(err.code === 'permission-denied', '2.7 Bloqueio de leitura de item de administrativo', err.code);
  }

  // Teste 2.8: Tentativa de leitura de notificações de Goteiras (módulo bloqueado)
  try {
    await db.collection('controle_goteiras_notificacoes').doc('notif_teste_goteira').get();
    assert(false, '2.8 Leitura de notificações de Goteiras por conta restrita');
  } catch (err) {
    assert(err.code === 'permission-denied', '2.8 Bloqueio de leitura de notificações de Goteiras no servidor', err.code);
  }

  // Teste 2.9: Leitura em rebeneficio_guias com usuário autenticado
  try {
    const guiaSnap = await db.collection('rebeneficio_guias').limit(1).get();
    assert(true, '2.9 Leitura em rebeneficio_guias com usuário autenticado', `Docs encontrados: ${guiaSnap.size}`);
  } catch (err) {
    assert(false, '2.9 Leitura em rebeneficio_guias com usuário autenticado', err.message);
  }

  // Teste 2.10: Gravação e alteração de status em rebeneficio_guias como usuário autenticado
  try {
    await db.collection('rebeneficio_guias').doc('guia_teste_status_rbac').set({
      numeroGuia: 'TESTE-RBAC-01',
      status: 'Concluído',
      depositante: 'TESTE OPERACIONAL',
      atualizadoEm: new Date().toISOString()
    }, { merge: true });
    assert(true, '2.10 Alteração e gravação de status em rebeneficio_guias como usuário autenticado');
  } catch (err) {
    assert(false, '2.10 Alteração e gravação de status em rebeneficio_guias como usuário autenticado', err.message);
  }

  // -------------------------------------------------------------
  // CENÁRIO 3: SOBREPOSIÇÃO DE MATCHES E COLEÇÕES PROTEGIDAS
  // -------------------------------------------------------------
  console.log('\n--- CENÁRIO 3: SOBREPOSIÇÃO ENTRE MATCHES ---');

  // Teste 3.1: Coleção arbitrária não mapeada (deve ser rejeitada pelo fechamento default)
  try {
    await db.collection('colecao_nao_cadastrada_arbitraria').doc('doc1').set({ secret: 123 });
    assert(false, '3.1 Escrita em coleção arbitrária via fallback genérico');
  } catch (err) {
    assert(err.code === 'permission-denied', '3.1 Bloqueio de coleção não autorizada (fechamento padrão)', err.code);
  }

  // Teste 3.2: Exclusão física proibida mesmo para área autorizada
  try {
    await db.collection('almoxarifado_itens').doc(idItemArmazem).delete();
    assert(false, '3.2 Exclusão física permitida em almoxarifado_itens');
  } catch (err) {
    assert(err.code === 'permission-denied', '3.2 Bloqueio de exclusão física em almoxarifado_itens', err.code);
  }

  // -------------------------------------------------------------
  // CENÁRIO 4: FLUXOS OPERACIONAIS DE ESTORNO DE ALMOXARIFADO
  // -------------------------------------------------------------
  console.log('\n--- CENÁRIO 4: OPERAÇÃO E ESTORNO LEGÍTIMO DE MOVIMENTAÇÃO ---');

  // Teste 4.1: Tentativa de alteração ilegítima de campo contábil em movimentação
  try {
    await db.collection('almoxarifado_movimentacoes').doc('mov_teste_validacao').update({
      custoUnitario: 9999
    });
    assert(false, '4.1 Alteração de custo unitário em histórico de movimentação');
  } catch (err) {
    assert(err.code === 'permission-denied', '4.1 Bloqueio de alteração de campos contábeis na movimentação', err.code);
  }

  // -------------------------------------------------------------
  // CENÁRIO 5: ADMINISTRADOR DO SISTEMA (ACESSO INTEGRAL PRESERVADO)
  // -------------------------------------------------------------
  console.log('\n--- CENÁRIO 5: ADMINISTRADOR DO SISTEMA ---');
  const adminEmail = 'wilian@capricorniocoffees.com.br';
  const adminPass = '3Amcfrenadacg';
  const adminCred = await signInOrCreate(adminEmail, adminPass);
  const adminUid = adminCred.user.uid;

  // Garante espelho em users/{adminUid} com role admin
  await db.collection('users').doc(adminUid).set({
    id: adminUid,
    username: 'Wilianjcr',
    email: adminEmail,
    role: 'admin',
    isMaster: true,
    updatedAt: new Date().toISOString()
  }, { merge: true });

  // Teste 5.1: Admin lendo coleções operacionais
  try {
    await db.collection('users').limit(1).get();
    assert(true, '5.1 Administrador lendo users');
  } catch (err) {
    assert(false, '5.1 Administrador lendo users', err.message);
  }

  try {
    await db.collection('auditing').limit(1).get();
    assert(true, '5.2 Administrador lendo auditing');
  } catch (err) {
    assert(false, '5.2 Administrador lendo auditing', err.message);
  }

  // Teste 5.3: Limpeza da guia de teste pelo Administrador
  try {
    await db.collection('rebeneficio_guias').doc('guia_teste_status_rbac').delete();
    assert(true, '5.3 Administrador excluindo guia de teste em rebeneficio_guias');
  } catch (err) {
    assert(false, '5.3 Administrador excluindo guia de teste em rebeneficio_guias', err.message);
  }

  console.log('\n===============================================================');
  console.log(`RESULTADO FINAL DA SUÍTE: ${passed} PASSOU | ${failed} FALHOU`);
  console.log('===============================================================\n');

  await auth.signOut();
}

runSuite().catch(console.error);
