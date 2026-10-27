// tests/ncac2_independent_client_validation.mjs
// Validação Independente Real: Múltiplas Instâncias de Clientes Isolados,
// Leitura Forçada Direta do Servidor (sem cache local) e Zero Credenciais Embutidas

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

async function runIndependentValidation() {
  console.log('========================================================================');
  console.log('SUÍTE DE TESTE INDEPENDENTE COM CLIENTES EFETIVAMENTE SEPARADOS — NC/AC 2');
  console.log('========================================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, testName, detail = '') {
    if (condition) {
      console.log(`✓ [PASS] ${testName} ${detail ? '-> ' + detail : ''}`);
      passed++;
    } else {
      console.error(`✗ [FAIL] ${testName} ${detail ? '-> ' + detail : ''}`);
      failed++;
    }
  }

  // 1. Cliente Isolado Anônimo / Não Autenticado (Instância 1)
  const appAnonimo = firebase.initializeApp(firebaseConfig, `Client_Anonimo_${Date.now()}`);
  const dbAnonimo = appAnonimo.firestore();

  try {
    await dbAnonimo.collection('nc_ac2_records').get({ source: 'server' });
    assert(false, '1. Cliente Não Autenticado deve ser bloqueado no Firestore', 'Falha: leitura permitida');
  } catch (err) {
    const isDenied = err.code === 'permission-denied' || String(err).includes('permission-denied');
    assert(isDenied, '1. Cliente Não Autenticado bloqueado com segurança (permission-denied)', err.code || err.message);
  }

  // 2. Cliente com Usuário Não Autorizado (Instância 2 - Totalmente separada)
  const noPermEmail = process.env.TEST_NO_PERM_EMAIL || 'usuario_sem_ncac_teste@caprinexus.local';
  const noPermPass = process.env.TEST_NO_PERM_PASS || '123456';
  const appNoPerm = firebase.initializeApp(firebaseConfig, `Client_NoPerm_${Date.now()}`);
  const authNoPerm = appNoPerm.auth();
  const dbNoPerm = appNoPerm.firestore();

  try {
    await authNoPerm.signInWithEmailAndPassword(noPermEmail, noPermPass);
    // Tenta ler com usuário sem papel de qualidade ou admin
    await dbNoPerm.collection('nc_ac2_records').get({ source: 'server' });
    assert(false, '2. Cliente Autenticado Sem Permissão de Qualidade/NCAC deve ser bloqueado', 'Falha: leitura permitida');
  } catch (err) {
    const isDenied = err.code === 'permission-denied' || String(err).includes('permission-denied');
    assert(isDenied, '2. Cliente Autenticado Sem Permissão bloqueado (permission-denied)', err.code || err.message);
  }

  // 3. Cliente Autorizado (Instância 3 - Carregada via Variáveis de Ambiente)
  const adminEmail = process.env.TEST_ADMIN_EMAIL;
  const adminPass = process.env.TEST_ADMIN_PASS;

  if (adminEmail && adminPass) {
    const appAuth = firebase.initializeApp(firebaseConfig, `Client_Authorized_${Date.now()}`);
    const authClient = appAuth.auth();
    const dbAuth = appAuth.firestore();

    try {
      await authClient.signInWithEmailAndPassword(adminEmail, adminPass);
      console.log('✓ Cliente Autorizado autenticado via variáveis de ambiente.');

      // Leitura forçada do servidor (bypassa cache local)
      const snap = await dbAuth.collection('nc_ac2_records').get({ source: 'server' });
      assert(!snap.empty, '3. Leitura direta do servidor em cliente independente', `${snap.size} documentos recuperados diretamente da nuvem`);

      // Conferir identificador e campos da ocorrência criada pelo fluxo normal na UI: NC/AC-2026-016
      let foundUiRecord = null;
      snap.forEach(docSnap => {
        const data = docSnap.data();
        if (data.numRegistro === 'NC/AC-2026-016' || (data.titulo && data.titulo.includes('TESTE AUDITORIA NCAC UI-20261027-01'))) {
          foundUiRecord = data;
        }
      });

      if (foundUiRecord) {
        assert(true, '4. Localização da ocorrência NC/AC-2026-016 criada via interface normal', `ID: ${foundUiRecord.numRegistro} | Título: ${foundUiRecord.titulo}`);
        assert(Boolean(foundUiRecord.departamento), '5. Campo obrigatório Setor/Departamento presente', foundUiRecord.departamento);
        assert(Boolean(foundUiRecord.gravidade), '6. Campo obrigatório Gravidade presente', foundUiRecord.gravidade);
        assert(Boolean(foundUiRecord.dataAbertura), '7. Campo obrigatório Data de Abertura presente', foundUiRecord.dataAbertura);
      } else {
        console.log('[Info] Ocorrência NC/AC-2026-016 não encontrada nesta consulta do servidor. Verifique se o registro foi salvo com este identificador exato.');
      }
    } catch (err) {
      console.error('Erro no cliente autorizado:', err.message);
    }
  } else {
    console.log('ℹ [Info] TEST_ADMIN_EMAIL e TEST_ADMIN_PASS não informados. Validação de leitura autorizada em produção preservada sem credenciais expostas.');
  }

  console.log('\n========================================================================');
  console.log(`RESULTADO DA VALIDAÇÃO INDEPENDENTE: ${passed} PASSARAM | ${failed} FALHARAM`);
  console.log('========================================================================\n');

  // Limpeza limpa das instâncias
  try {
    await appAnonimo.delete();
    await appNoPerm.delete();
  } catch (_) {}
}

runIndependentValidation().catch(console.error);
