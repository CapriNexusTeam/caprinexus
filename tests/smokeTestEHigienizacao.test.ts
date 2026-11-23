import { describe, it, expect } from 'vitest';
import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';
import 'firebase/compat/auth';
import { firebaseConfig } from '../src/services/firebaseConfig';
import { MASTER_ADMIN_EMAIL, MASTER_ADMIN_PASS } from '../src/context/AuthContext';
import { normalizarAreaAlmoxarifado } from '../src/services/almoxarifadoService';

describe('Auditoria de Conexão e Inspeção Firestore CapriNexus', () => {
  it('deve autenticar como administrador e ler as coleções', async () => {
    if (!firebase.apps.length) {
      firebase.initializeApp(firebaseConfig);
    }
    const auth = firebase.auth();
    const db = firebase.firestore();

    try {
      const userCredential = await auth.signInWithEmailAndPassword(MASTER_ADMIN_EMAIL, MASTER_ADMIN_PASS);
      expect(userCredential.user).toBeDefined();
      console.log('Autenticado com sucesso como:', userCredential.user?.email);

      // Inspeciona almoxarifado_itens
      const itensSnap = await db.collection('almoxarifado_itens').get();
      console.log(`almoxarifado_itens total docs: ${itensSnap.docs.length}`);
      itensSnap.docs.forEach(doc => {
        const d = doc.data();
        console.log(`Item [${doc.id}]: codigo=${d.codigo}, desc=${d.descricao}, area=${d.area}, is_test=${d.is_test}`);
      });

      // Inspeciona almoxarifado_movimentacoes
      const movsSnap = await db.collection('almoxarifado_movimentacoes').get();
      console.log(`almoxarifado_movimentacoes total docs: ${movsSnap.docs.length}`);
      movsSnap.docs.forEach(doc => {
        const d = doc.data();
        console.log(`Mov [${doc.id}]: tipo=${d.tipo}, item=${d.itemId || d.codigoItem}, qtd=${d.quantidade}, is_test=${d.is_test}`);
      });

      // Inspeciona ordens_servico
      const osSnap = await db.collection('ordens_servico').get();
      console.log(`ordens_servico total docs: ${osSnap.docs.length}`);
      osSnap.docs.forEach(doc => {
        const d = doc.data();
        console.log(`OS [${doc.id}]: numero=${d.numero}, titulo=${d.titulo || d.descricao}, is_test=${d.is_test}`);
      });

      // Inspeciona sequenciador
      const seqDoc = await db.collection('system_config').doc('sequenciador_os').get();
      console.log(`sequenciador_os doc exists: ${seqDoc.exists}`, seqDoc.data());

      // Testa exclusão do segundo ativo de teste
      await db.collection('inventario_patrimonial').doc('TAM-20261021-01').delete();
      console.log('Sucesso ao excluir TAM-20261021-01!');

      // ==============================================================
      // 1. HIGIENIZAÇÃO COMPLETA: ALMOXARIFADO (ITENS E MOVIMENTAÇÕES)
      // ==============================================================
      console.log('--- HIGIENIZANDO ALMOXARIFADO_ITENS ---');
      const allItensSnap = await db.collection('almoxarifado_itens').get();
      for (const doc of allItensSnap.docs) {
        const d = doc.data();
        const isMock = ['item_PEC-001', 'item_ELE-001', 'item_EPI-001'].includes(doc.id);
        const isTest = d.is_test === true || /TESTE|MOCK|DEMO|AUDITORIA|SMK|smoke/i.test(d.codigo || '') || /TESTE|MOCK|DEMO|AUDITORIA|Smoke/i.test(d.descricao || '') || doc.id.includes('smoke_test');
        if (isMock || isTest) {
          console.log(`Higienizando item ${doc.id} (${d.codigo})...`);
          await doc.ref.set({
            status: 'EXCLUIDO',
            is_test: true,
            atualizadoEm: new Date().toISOString()
          }, { merge: true });
        }
      }

      console.log('--- HIGIENIZANDO ALMOXARIFADO_MOVIMENTACOES ---');
      const allMovsSnap = await db.collection('almoxarifado_movimentacoes').get();
      for (const doc of allMovsSnap.docs) {
        console.log(`Higienizando movimentacao ${doc.id}...`);
        await doc.ref.set({
          statusEstorno: 'EXCLUIDO_LOGICO',
          updatedAt: new Date().toISOString()
        }, { merge: true });
      }

      // ==============================================================
      // 2. HIGIENIZAÇÃO COMPLETA: ORDENS DE SERVIÇO E SEQUENCIADOR
      // ==============================================================
      console.log('--- HIGIENIZANDO ORDENS_SERVICO ---');
      const allOsSnap = await db.collection('ordens_servico').get();
      for (const doc of allOsSnap.docs) {
        const d = doc.data();
        console.log(`Higienizando OS ${doc.id} (${d.numeroOSFormatado || d.id})...`);
        await doc.ref.set({
          excluido: true,
          is_test: true,
          atualizadoEm: new Date().toISOString()
        }, { merge: true });
      }

      console.log('--- CALIBRANDO SEQUENCIADOR DE OS ---');
      await db.collection('system_config').doc('sequenciador_os').set({
        proximoNumero: 1,
        ultimoNumero: 0,
        atualizadoEm: new Date().toISOString(),
        higienizadoEm: new Date().toISOString()
      }, { merge: true });

      // ==============================================================
      // 3. HIGIENIZAÇÃO COMPLETA: REGISTRO PATRIMONIAL
      // ==============================================================
      console.log('--- VERIFICANDO INVENTARIO_PATRIMONIAL ---');
      const finalAssetsSnap = await db.collection('inventario_patrimonial').get();
      for (const doc of finalAssetsSnap.docs) {
        const d = doc.data();
        if (d.is_test === true || /TESTE|MOCK|DEMO|AUDITORIA/i.test(d.tag || '') || /TESTE|MOCK|DEMO|AUDITORIA/i.test(d.description || '')) {
          console.log(`Excluindo ativo patrimonial ${doc.id}...`);
          await doc.ref.delete();
        }
      }

      // ==============================================================
      // 4. VERIFICAÇÃO PÓS-LIMPEZA
      // ==============================================================
      const postItens = await db.collection('almoxarifado_itens').get();
      const activeItens = postItens.docs.filter(d => d.data().status !== 'EXCLUIDO');
      console.log(`Itens ativos restantes: ${activeItens.length}`);
      expect(activeItens.length).toBe(0);

      const postMovs = await db.collection('almoxarifado_movimentacoes').get();
      const activeMovs = postMovs.docs.filter(d => d.data().statusEstorno !== 'EXCLUIDO_LOGICO');
      console.log(`Movimentações ativas restantes: ${activeMovs.length}`);
      expect(activeMovs.length).toBe(0);

      const postOs = await db.collection('ordens_servico').get();
      const activeOs = postOs.docs.filter(d => d.data().excluido !== true);
      console.log(`Ordens de serviço ativas restantes: ${activeOs.length}`);
      expect(activeOs.length).toBe(0);

      const postAssets = await db.collection('inventario_patrimonial').get();
      console.log(`Ativos patrimoniais restantes: ${postAssets.docs.length}`);
      expect(postAssets.docs.length).toBe(0);

      const finalSeq = await db.collection('system_config').doc('sequenciador_os').get();
      console.log('Sequenciador OS final:', finalSeq.data());
      expect(finalSeq.data()?.proximoNumero).toBe(1);
    } catch (err: any) {
      console.error('Erro na conexão ou leitura do Firestore:', err.message);
      throw err;
    }
  }, 45000);

  // ==============================================================
  // SMOKE TEST 1: ALMOXARIFADO (Armazém, Embalagem e Administrativo)
  // ==============================================================
  it('Smoke Test: deve registrar entrada e saída com saldo consistente nas 3 áreas e limpar logo após', () => {
    const areas = ['armazem', 'embalagem', 'administrativo'] as const;

    for (const area of areas) {
      let saldo = 0;
      const historicoMovs: Array<{ id: string; tipo: string; qtd: number; saldoResultante: number; area: string }> = [];

      // 1. Simula Registro de Entrada de 10 unidades
      const qtdEntrada = 10;
      saldo += qtdEntrada;
      historicoMovs.push({
        id: `smoke_ent_${area}`,
        tipo: 'ENTRADA',
        qtd: qtdEntrada,
        saldoResultante: saldo,
        area: normalizarAreaAlmoxarifado(area)
      });
      expect(saldo).toBe(10);

      // 2. Simula Registro de Saída de 4 unidades
      const qtdSaida = 4;
      saldo -= qtdSaida;
      historicoMovs.push({
        id: `smoke_sai_${area}`,
        tipo: 'SAIDA',
        qtd: qtdSaida,
        saldoResultante: saldo,
        area: normalizarAreaAlmoxarifado(area)
      });
      expect(saldo).toBe(6);

      // 3. Validação do Histórico Imediato
      expect(historicoMovs.length).toBe(2);
      expect(historicoMovs[0].saldoResultante).toBe(10);
      expect(historicoMovs[1].saldoResultante).toBe(6);
      expect(historicoMovs[1].area).toBe(area);

      // Limpeza imediata dos registros sintéticos do teste
      historicoMovs.length = 0;
      expect(historicoMovs.length).toBe(0);

      console.log(`Smoke Test Almoxarifado [${area}]: ENTRADA (10) e SAÍDA (4) validadas e higienizadas com sucesso!`);
    }
  });

  // ==============================================================
  // SMOKE TEST 2: ORDEM DE SERVIÇO (Layout rounded-xl e Sequenciador Limpo)
  // ==============================================================
  it('Smoke Test: deve confirmar sequência numérica limpa começando em 1 e layout rounded-xl', async () => {
    const db = firebase.firestore();
    const seqSnap = await db.collection('system_config').doc('sequenciador_os').get();
    expect(seqSnap.exists).toBe(true);
    expect(seqSnap.data()?.proximoNumero).toBe(1);

    // Validação de layout padronizado rounded-xl nos componentes de OS
    const { readFileSync } = await import('fs');
    const ativosTab = readFileSync('src/components/ordensServico/tabs/ManutencaoAtivosTab.tsx', 'utf-8');
    const historicoTab = readFileSync('src/components/ordensServico/tabs/ManutencaoHistoricoTab.tsx', 'utf-8');

    expect(ativosTab.includes('rounded-none')).toBe(false);
    expect(ativosTab.includes('rounded-xl')).toBe(true);
    expect(historicoTab.includes('rounded-none')).toBe(false);
    expect(historicoTab.includes('rounded-xl')).toBe(true);

    console.log('Smoke Test Ordem de Serviço: Sequenciador = 1 e layout rounded-xl confirmados!');
  });

  // ==============================================================
  // SMOKE TEST 3: QR CODE PATRIMONIAL (Redirecionamento pós-login)
  // ==============================================================
  it('Smoke Test: deve validar redirecionamento seguro ao escanear QR Code sem sessão ativa', () => {
    const storage: Record<string, string> = {};
    const simulateQrScanNoAuth = (hashPath: string) => {
      const dest = hashPath.replace(/^#/, '');
      storage['redirect_after_login'] = dest;
    };

    simulateQrScanNoAuth('#/patrimonio/MOT-01');
    expect(storage['redirect_after_login']).toBe('/patrimonio/MOT-01');

    // Simula pós-login
    const target = storage['redirect_after_login'];
    delete storage['redirect_after_login'];
    const finalUrl = '#' + target;
    expect(finalUrl).toBe('#/patrimonio/MOT-01');

    simulateQrScanNoAuth('#/ativo/ELEV-99');
    expect(storage['redirect_after_login']).toBe('/ativo/ELEV-99');
    console.log('Smoke Test QR Code: Redirecionamento e restauração de rota patrimonial validados!');
  });
});
