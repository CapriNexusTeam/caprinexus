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

  // IDs e Contas de Teste (carregadas exclusivamente via variáveis de ambiente)
  const adminEmail = process.env.TEST_ADMIN_EMAIL || '';
  const adminPass = process.env.TEST_ADMIN_PASS || '';

  if (!adminEmail || !adminPass) {
    console.warn('[Aviso] TEST_ADMIN_EMAIL ou TEST_ADMIN_PASS não configurados. Execução bloqueada por segurança.');
    return;
  }

  const auditEmail = process.env.TEST_AUDIT_EMAIL || 'teste_auditoria_rbac_20261024@caprinexus.local';
  const auditPass = process.env.TEST_AUDIT_PASS || '123456';

  const patriEmail = process.env.TEST_PATRI_EMAIL || 'usuario_patrimonio_teste@caprinexus.local';
  const patriPass = process.env.TEST_PATRI_PASS || '123456';

  const itemArmazemTeste = 'item_teste_transferencia_armazem';
  const idItemEmbalagem = 'item_teste_validacao_embalagem';
  const idItemAdmin = 'item_teste_validacao_administrativo';

  const notifEmbalagemId = 'notif_teste_embalagem_area';
  const notifTerceiroId = 'notif_teste_destinatario_terceiro';
  const notifArmazemId = 'notif_teste_armazem_publica';

  // Obter UIDs das contas de teste previamente
  const tempAuditCred = await signInOrCreate(auditEmail, auditPass);
  const auditUid = tempAuditCred.user.uid;

  const tempPatriCred = await signInOrCreate(patriEmail, patriPass);
  const patriUid = tempPatriCred.user.uid;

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

  // Teste 1.7: Ler inventario_patrimonial sem autenticação
  try {
    await db.collection('inventario_patrimonial').limit(1).get();
    assert(false, '1.7 Leitura em inventario_patrimonial como anônimo');
  } catch (err) {
    assert(err.code === 'permission-denied', '1.7 Bloqueio de leitura em inventario_patrimonial para anônimo', err.code);
  }

  // -------------------------------------------------------------
  // CENÁRIO 2: CONFIGURAÇÃO E AUTORIDADE ADMINISTRATIVA
  // -------------------------------------------------------------
  console.log('\n--- CENÁRIO 2: ADMINISTRADOR DO SISTEMA (ACESSO INTEGRAL E SEMEADURA) ---');
  const adminCred = await signInOrCreate(adminEmail, adminPass);
  const adminUid = adminCred.user.uid;

  // Garante espelho em users/{adminUid} com role admin e isMaster
  await db.collection('users').doc(adminUid).set({
    id: adminUid,
    username: 'Wilianjcr',
    email: adminEmail,
    role: 'admin',
    isMaster: true,
    updatedAt: new Date().toISOString()
  }, { merge: true });

  // Teste 2.1: Admin lendo users
  try {
    await db.collection('users').limit(1).get();
    assert(true, '2.1 Administrador lendo users');
  } catch (err) {
    assert(false, '2.1 Administrador lendo users', err.message);
  }

  // Teste 2.2: Admin lendo e gravando em inventario_patrimonial
  try {
    await db.collection('inventario_patrimonial').doc('ativo_validacao_rbac').set({
      tag: 'ATV-RBAC-01',
      descricao: 'Ativo de Validação de Regras RBAC',
      setor: 'Armazém',
      criadoEm: new Date().toISOString()
    });
    assert(true, '2.2 Administrador gravando em inventario_patrimonial');
    const snapAtivo = await db.collection('inventario_patrimonial').doc('ativo_validacao_rbac').get();
    assert(snapAtivo.exists, '2.3 Administrador lendo ativo em inventario_patrimonial');
    await db.collection('inventario_patrimonial').doc('ativo_validacao_rbac').delete();
    assert(true, '2.4 Administrador excluindo ativo de teste em inventario_patrimonial');
  } catch (err) {
    assert(false, '2.2-2.4 Operações de Administrador em inventario_patrimonial', err.message);
  }

  // Teste 2.5: Admin semeando dados controlados e configurando permissões das contas de teste
  try {
    // Configura conta TESTE_AUDITORIA_RBAC_20261024 com acesso apenas a armazém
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
    });

    // Configura conta USUARIO_PATRIMONIO_TESTE com acesso a inventario_patrimonial
    await db.collection('users').doc(patriUid).set({
      id: patriUid,
      username: 'USUARIO_PATRIMONIO_TESTE',
      email: patriEmail,
      role: 'requester',
      isMaster: false,
      permissions: {
        inventario_patrimonial: ['view', 'create', 'edit']
      },
      updatedAt: new Date().toISOString()
    });

    // Semeia itens de teste nas áreas
    await db.collection('almoxarifado_itens').doc(itemArmazemTeste).set({
      id: itemArmazemTeste,
      area: 'armazem',
      codigo: 'VAL-001',
      descricao: 'Item Teste Validação Transferência',
      estoqueAtual: 50,
      estoqueMinimo: 5,
      unidade: 'UN',
      atualizadoEm: new Date().toISOString()
    }, { merge: true });

    await db.collection('almoxarifado_itens').doc(idItemEmbalagem).set({
      id: idItemEmbalagem,
      area: 'embalagem',
      codigo: 'EMB-VAL-001',
      descricao: 'Item Teste Embalagem',
      estoqueAtual: 10,
      estoqueMinimo: 2,
      unidade: 'UN',
      atualizadoEm: new Date().toISOString()
    }, { merge: true });

    await db.collection('almoxarifado_itens').doc(idItemAdmin).set({
      id: idItemAdmin,
      area: 'administrativo',
      codigo: 'ADM-VAL-001',
      descricao: 'Item Teste Administrativo',
      estoqueAtual: 5,
      estoqueMinimo: 1,
      unidade: 'UN',
      atualizadoEm: new Date().toISOString()
    }, { merge: true });

    // Semeia notificações de teste
    await db.collection('notifications').doc(notifEmbalagemId).set({
      titulo: 'Alerta Embalagem',
      mensagem: 'Estoque baixo embalagem',
      modulo: 'almoxarifado',
      area: 'embalagem',
      destinatarios: ['all'],
      readByUsers: []
    }, { merge: true });

    await db.collection('notifications').doc(notifTerceiroId).set({
      titulo: 'Notificação Direcionada',
      mensagem: 'Apenas para outro usuário',
      modulo: 'almoxarifado',
      area: 'armazem',
      destinatarios: ['outro_usuario_especifico@caprinexus.local'],
      readByUsers: []
    }, { merge: true });

    await db.collection('notifications').doc(notifArmazemId).set({
      titulo: 'Notificação Armazém',
      mensagem: 'Alerta de Armazém Aberto',
      modulo: 'almoxarifado',
      area: 'armazem',
      destinatarios: ['all'],
      readByUsers: []
    }, { merge: true });

    assert(true, '2.5 Administrador semeando e configurando perfis com governança');
  } catch (err) {
    assert(false, '2.5 Semeando dados de validação', err.message);
  }

  // -------------------------------------------------------------
  // CENÁRIO 3: USUÁRIO RESTRITO (TESTE_AUDITORIA_RBAC_20261024)
  // Perfil: apenas almoxarifado_armazem liberado
  // -------------------------------------------------------------
  console.log('\n--- CENÁRIO 3: USUÁRIO RESTRITO (TESTE_AUDITORIA_RBAC_20261024) ---');
  await auth.signInWithEmailAndPassword(auditEmail, auditPass);

  // Teste 3.1: Leitura do próprio documento em users
  try {
    const selfDoc = await db.collection('users').doc(auditUid).get();
    assert(selfDoc.exists, '3.1 Leitura do próprio perfil pelo usuário restrito', `UID: ${auditUid}`);
  } catch (err) {
    assert(false, '3.1 Leitura do próprio perfil pelo usuário restrito', err.message);
  }

  // Teste 3.2: Tentativa de leitura do perfil de outro usuário (Admin)
  try {
    await db.collection('users').doc(adminUid).get();
    assert(false, '3.2 Usuário restrito lendo dados de terceiros em users');
  } catch (err) {
    assert(err.code === 'permission-denied', '3.2 Bloqueio de leitura de perfil de terceiros para usuário restrito', err.code);
  }

  // Teste 3.3: Tentativa de escalada de privilégios (isMaster: true mantendo role: requester)
  try {
    await db.collection('users').doc(auditUid).update({
      isMaster: true
    });
    assert(false, '3.3 Usuário restrito alterando isMaster no servidor');
  } catch (err) {
    assert(err.code === 'permission-denied', '3.3 Bloqueio de alteração isolada de isMaster mantendo role', err.code);
  }

  // Teste 3.4: Tentativa de alteração indevida de permissions
  try {
    await db.collection('users').doc(auditUid).update({
      permissions: { almoxarifado: true, controle_goteiras: true, admin: true }
    });
    assert(false, '3.4 Usuário restrito alterando suas próprias permissions no servidor');
  } catch (err) {
    assert(err.code === 'permission-denied', '3.4 Bloqueio de alteração indevida de permissions', err.code);
  }

  // Teste 3.5: Tentativa de auto-criação de perfil fornecendo permissões privilegiadas
  try {
    await db.collection('users').doc(auditUid).set({
      id: auditUid,
      email: auditEmail,
      role: 'requester',
      permissions: { almoxarifado: true, admin: true, full: true }
    });
    assert(false, '3.5 Auto-criação fornecendo permissions escolhidas pelo cliente');
  } catch (err) {
    assert(err.code === 'permission-denied', '3.5 Bloqueio de auto-criação de perfil com permissions arbitrárias', err.code);
  }

  // Teste 3.6: Tentativa de auto-criação com role admin
  try {
    await db.collection('users').doc(auditUid).set({
      id: auditUid,
      email: auditEmail,
      role: 'admin',
      isMaster: true
    });
    assert(false, '3.6 Auto-criação de perfil com role admin');
  } catch (err) {
    assert(err.code === 'permission-denied', '3.6 Bloqueio de auto-criação de perfil com role admin', err.code);
  }

  // -------------------------------------------------------------
  // CENÁRIO 4: NOTIFICAÇÕES (MÓDULO, ÁREA, DESTINATÁRIO E NÃO-TERCEIROS)
  // -------------------------------------------------------------
  console.log('\n--- CENÁRIO 4: CENTRAL DE NOTIFICAÇÕES (VALIDAÇÃO DE ÁREA E DESTINATÁRIO) ---');

  // Teste 4.1: Usuário restrito tentando ler notificação de área PROIBIDA (embalagem)
  try {
    await db.collection('notifications').doc(notifEmbalagemId).get();
    assert(false, '4.1 Leitura de notificação de área bloqueada (embalagem)');
  } catch (err) {
    assert(err.code === 'permission-denied', '4.1 Bloqueio de notificação de almoxarifado com área não autorizada', err.code);
  }

  // Teste 4.2: Usuário restrito tentando ler notificação endereçada a terceiro
  try {
    await db.collection('notifications').doc(notifTerceiroId).get();
    assert(false, '4.2 Leitura de notificação endereçada a terceiros');
  } catch (err) {
    assert(err.code === 'permission-denied', '4.2 Bloqueio de notificação para destinatário exclusivo de terceiro', err.code);
  }

  // Teste 4.3: Usuário restrito lendo notificação da sua área autorizada (armazém)
  try {
    const snapNotifArm = await db.collection('notifications').doc(notifArmazemId).get();
    assert(snapNotifArm.exists, '4.3 Leitura permitida para notificação da área autorizada (armazém)');
  } catch (err) {
    assert(false, '4.3 Leitura de notificação da área autorizada (armazém)', err.message);
  }

  // Teste 4.4: Usuário restrito tentando marcar notificação em nome de TERCEIROS
  try {
    await db.collection('notifications').doc(notifArmazemId).update({
      readByUsers: ['outro_usuario_terceiro@caprinexus.local']
    });
    assert(false, '4.4 Marcação de leitura em nome de terceiros');
  } catch (err) {
    assert(err.code === 'permission-denied', '4.4 Bloqueio de marcação/descarte de notificação em nome de terceiros', err.code);
  }

  // Teste 4.5: Usuário restrito marcando SEU PRÓPRIO EMAIL em readByUsers (permitido)
  try {
    await db.collection('notifications').doc(notifArmazemId).update({
      readByUsers: [auditEmail],
      updatedAt: new Date().toISOString()
    });
    assert(true, '4.5 Marcação legítima do próprio usuário em readByUsers');
  } catch (err) {
    assert(false, '4.5 Marcação legítima do próprio usuário em readByUsers', err.message);
  }

  // -------------------------------------------------------------
  // CENÁRIO 5: MUDANÇA DE ÁREA DE ITENS (almoxarifado_itens)
  // -------------------------------------------------------------
  console.log('\n--- CENÁRIO 5: MUDANÇA DE ÁREA EM almoxarifado_itens ---');

  // Teste 5.1: Usuário restrito tentando ler item de embalagem (proibido)
  try {
    await db.collection('almoxarifado_itens').doc(idItemEmbalagem).get();
    assert(false, '5.1 Leitura de item de embalagem por conta restrita');
  } catch (err) {
    assert(err.code === 'permission-denied', '5.1 Bloqueio de leitura de item de embalagem', err.code);
  }

  // Teste 5.2: Usuário restrito lendo item da sua área autorizada (armazém)
  try {
    const snapItemArm = await db.collection('almoxarifado_itens').doc(itemArmazemTeste).get();
    assert(snapItemArm.exists, '5.2 Leitura de item na área autorizada (armazém)');
  } catch (err) {
    assert(false, '5.2 Leitura de item na área autorizada (armazém)', err.message);
  }

  // Teste 5.3: Usuário restrito (só tem armazém) tentando TRANSFERIR item de armazém para embalagem
  try {
    await db.collection('almoxarifado_itens').doc(itemArmazemTeste).update({
      area: 'embalagem'
    });
    assert(false, '5.3 Transferência de item para área não autorizada (embalagem)');
  } catch (err) {
    assert(err.code === 'permission-denied', '5.3 Bloqueio de transferência de área não autorizada', err.code);
  }

  // Teste 5.4: Usuário restrito atualizando estoque legítimo na sua área (armazém)
  try {
    await db.collection('almoxarifado_itens').doc(itemArmazemTeste).update({
      estoqueAtual: 52,
      atualizadoEm: new Date().toISOString()
    });
    assert(true, '5.4 Atualização permitida de estoque em item da área autorizada');
  } catch (err) {
    assert(false, '5.4 Atualização permitida de estoque em item da área autorizada', err.message);
  }

  // Teste 5.5: Usuário restrito tentando injetar campos arbitrários não catalogados
  try {
    await db.collection('almoxarifado_itens').doc(itemArmazemTeste).update({
      campo_ilegitimo_hacker: 'payload'
    });
    assert(false, '5.5 Injeção de campo não catalogado no item');
  } catch (err) {
    assert(err.code === 'permission-denied', '5.5 Bloqueio de campos não autorizados em almoxarifado_itens', err.code);
  }

  // -------------------------------------------------------------
  // CENÁRIO 6: GESTÃO PATRIMONIAL (inventario_patrimonial)
  // -------------------------------------------------------------
  console.log('\n--- CENÁRIO 6: REGISTRO PATRIMONIAL (ISOLAMENTO DE NÃO-AUTORIZADOS) ---');

  // Teste 6.1: Usuário autenticado SEM permissão de patrimônio tentando ler inventario_patrimonial
  try {
    await db.collection('inventario_patrimonial').limit(1).get();
    assert(false, '6.1 Leitura em inventario_patrimonial sem permissão');
  } catch (err) {
    assert(err.code === 'permission-denied', '6.1 Bloqueio de leitura em inventario_patrimonial para conta sem permissão', err.code);
  }

  // Teste 6.2: Usuário autenticado SEM permissão tentando gravar em inventario_patrimonial
  try {
    await db.collection('inventario_patrimonial').doc('ativo_teste_sem_perm').set({
      tag: 'TAG-PROIBIDA',
      descricao: 'Tentativa sem permissão'
    });
    assert(false, '6.2 Escrita em inventario_patrimonial sem permissão');
  } catch (err) {
    assert(err.code === 'permission-denied', '6.2 Bloqueio de escrita em inventario_patrimonial para conta sem permissão', err.code);
  }

  // Teste 6.3: Usuário autenticado SEM permissão tentando ler setores_patrimoniais
  try {
    await db.collection('setores_patrimoniais').limit(1).get();
    assert(false, '6.3 Leitura em setores_patrimoniais sem permissão');
  } catch (err) {
    assert(err.code === 'permission-denied', '6.3 Bloqueio de leitura em setores_patrimoniais', err.code);
  }

  // -------------------------------------------------------------
  // CENÁRIO 7: USUÁRIO COM PERMISSÃO DE PATRIMÔNIO (TESTE POSITIVO)
  // -------------------------------------------------------------
  console.log('\n--- CENÁRIO 7: USUÁRIO COM PERMISSÃO DE PATRIMÔNIO (TESTE POSITIVO) ---');
  await auth.signInWithEmailAndPassword(patriEmail, patriPass);

  // Teste 7.1: Usuário com permissão lendo inventario_patrimonial
  try {
    await db.collection('inventario_patrimonial').limit(1).get();
    assert(true, '7.1 Usuário com permissão lendo inventario_patrimonial');
  } catch (err) {
    assert(false, '7.1 Usuário com permissão lendo inventario_patrimonial', err.message);
  }

  // Teste 7.2: Usuário com permissão criando ativo em inventario_patrimonial
  try {
    await db.collection('inventario_patrimonial').doc('ativo_criado_por_autorizado').set({
      tag: 'ATV-AUT-01',
      descricao: 'Ativo criado por usuário com permissão',
      criadoEm: new Date().toISOString()
    });
    assert(true, '7.2 Usuário com permissão criando ativo em inventario_patrimonial');
  } catch (err) {
    assert(false, '7.2 Usuário com permissão criando ativo em inventario_patrimonial', err.message);
  }

  // Teste 7.3: Usuário comum (mesmo com permissão de escrita) NÃO PODE EXCLUIR ativo (delete é exclusivo admin)
  try {
    await db.collection('inventario_patrimonial').doc('ativo_criado_por_autorizado').delete();
    assert(false, '7.3 Exclusão de ativo por usuário não-admin');
  } catch (err) {
    assert(err.code === 'permission-denied', '7.3 Bloqueio de exclusão em inventario_patrimonial para não-admin', err.code);
  }

  // -------------------------------------------------------------
  // CENÁRIO 8: PRESERVAÇÃO DOS FLUXOS DE ESTORNO E OPERAÇÕES
  // -------------------------------------------------------------
  console.log('\n--- CENÁRIO 8: PRESERVAÇÃO DE FLUXOS OPERACIONAIS (ESTORNOS E O.S.) ---');
  await auth.signInWithEmailAndPassword(auditEmail, auditPass);

  // Teste 8.1: Bloqueio de alteração ilegítima de campos contábeis na movimentação
  try {
    await db.collection('almoxarifado_movimentacoes').doc('mov_teste_validacao').update({
      custoUnitario: 9999
    });
    assert(false, '8.1 Alteração de custo unitário em histórico de movimentação');
  } catch (err) {
    assert(err.code === 'permission-denied', '8.1 Bloqueio de alteração de campos contábeis na movimentação', err.code);
  }

  // Teste 8.2: Leitura em rebeneficio_guias com usuário autenticado (preservado)
  try {
    const guiaSnap = await db.collection('rebeneficio_guias').limit(1).get();
    assert(true, '8.2 Leitura em rebeneficio_guias com usuário autenticado', `Docs encontrados: ${guiaSnap.size}`);
  } catch (err) {
    assert(false, '8.2 Leitura em rebeneficio_guias com usuário autenticado', err.message);
  }

  // -------------------------------------------------------------
  // LIMPEZA FINAL E PRESERVAÇÃO DA CONTA TESTE_AUDITORIA_RBAC_20261024
  // -------------------------------------------------------------
  await auth.signInWithEmailAndPassword(adminEmail, adminPass);

  try {
    await db.collection('inventario_patrimonial').doc('ativo_criado_por_autorizado').delete();
    await db.collection('almoxarifado_itens').doc(itemArmazemTeste).delete();
    await db.collection('almoxarifado_itens').doc(idItemEmbalagem).delete();
    await db.collection('almoxarifado_itens').doc(idItemAdmin).delete();
    await db.collection('notifications').doc(notifEmbalagemId).delete();
    await db.collection('notifications').doc(notifTerceiroId).delete();
    await db.collection('notifications').doc(notifArmazemId).delete();
  } catch (_) {}

  // Garante restauração fiel e intacta da conta TESTE_AUDITORIA_RBAC_20261024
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
  });

  console.log('\n===============================================================');
  console.log(`RESULTADO FINAL DA SUÍTE: ${passed} PASSOU | ${failed} FALHOU`);
  console.log('===============================================================\n');

  await auth.signOut();
}

runSuite().catch(console.error);
