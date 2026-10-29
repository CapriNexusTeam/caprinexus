import test from 'node:test';
import assert from 'node:assert/strict';
import { db } from '../src/services/firebaseConfig';
import { almoxarifadoService } from '../src/services/almoxarifadoService';
import { AlmoxarifadoItem, AlmoxarifadoArea } from '../src/types/almoxarifadoTypes';
import { hasPermission, UserPermissions } from '../src/rbac';
import { User } from '../src/types';

// Mock do Firestore para testes unitários offline e independentes de credenciais
db.collection = (() => ({
  doc: () => ({
    set: async () => {},
    update: async () => {},
    delete: async () => {},
    get: async () => ({ exists: false, data: () => ({}) })
  })
})) as any;

test('Bloco 1 — Segregação dos Três Almoxarifados (Armazém, Embalagem e Administrativo)', async (t) => {
  // Limpa o estado em memória para teste isolado
  (almoxarifadoService as any).itens = [];
  (almoxarifadoService as any).movimentacoes = [];

  await t.test('1. Segregação de Catálogo e Itens por Ambiente', async () => {
    // 1. Cadastra item no Almoxarifado do Armazém
    const itemArmazem = await almoxarifadoService.saveItem({
      codigo: 'ROL-6204',
      descricao: 'Rolamento Blindado 6204 2RS',
      categoria: 'Rolamentos',
      unidade: 'UN',
      estoqueAtual: 10,
      estoqueMinimo: 2,
      custoUnitario: 25.50,
      area: 'armazem',
      equipamentosCompativeis: ['E-01', 'E-02']
    }, 'armazem');

    // 2. Cadastra item no Almoxarifado Embalagem
    const itemEmbalagem = await almoxarifadoService.saveItem({
      codigo: 'SAC-60KG',
      descricao: 'Saca de Juta Oficial 60kg Exportação',
      categoria: 'Sacarias',
      unidade: 'UN',
      estoqueAtual: 500,
      estoqueMinimo: 100,
      custoUnitario: 12.00,
      area: 'embalagem'
    }, 'embalagem');

    // 3. Cadastra item no Almoxarifado Administrativo
    const itemAdmin = await almoxarifadoService.saveItem({
      codigo: 'TON-HP105',
      descricao: 'Cartucho de Toner HP 105A Preto',
      categoria: 'Informática',
      unidade: 'UN',
      estoqueAtual: 4,
      estoqueMinimo: 1,
      custoUnitario: 89.90,
      area: 'administrativo'
    }, 'administrativo');

    // Validação da separação estrita
    const itensArmazem = almoxarifadoService.getItens('armazem');
    const itensEmbalagem = almoxarifadoService.getItens('embalagem');
    const itensAdmin = almoxarifadoService.getItens('administrativo');

    assert.strictEqual(itensArmazem.some(i => i.codigo === 'ROL-6204'), true, 'Armazém deve conter o rolamento');
    assert.strictEqual(itensArmazem.some(i => i.codigo === 'SAC-60KG'), false, 'Armazém NÃO pode conter sacaria de embalagem');
    assert.strictEqual(itensArmazem.some(i => i.codigo === 'TON-HP105'), false, 'Armazém NÃO pode conter toner administrativo');

    assert.strictEqual(itensEmbalagem.some(i => i.codigo === 'SAC-60KG'), true, 'Embalagem deve conter sacaria');
    assert.strictEqual(itensEmbalagem.some(i => i.codigo === 'ROL-6204'), false, 'Embalagem NÃO pode conter rolamento de armazém');

    assert.strictEqual(itensAdmin.some(i => i.codigo === 'TON-HP105'), true, 'Administrativo deve conter toner');
    assert.strictEqual(itensAdmin.some(i => i.codigo === 'ROL-6204'), false, 'Administrativo NÃO pode conter rolamento');
  });

  await t.test('2. Kardex e Movimentações Isoladas por Área', async () => {
    const itemEmb = almoxarifadoService.getItem('SAC-60KG', 'embalagem');
    assert.ok(itemEmb, 'Item de embalagem deve existir');

    // Registra saída na Embalagem
    const movSaidaEmb = await almoxarifadoService.registrarMovimentacao({
      itemId: itemEmb.id,
      codigo: itemEmb.codigo,
      tipo: 'SAIDA',
      quantidade: 50,
      usuario: 'Operador Embalagem',
      motivo: 'Expedição Lote 452',
      setor: 'Produção'
    });

    assert.strictEqual(movSaidaEmb.area, 'embalagem', 'Movimentação deve pertencer à área embalagem');
    assert.strictEqual(movSaidaEmb.saldoResultante, 450, 'Saldo resultante deve ser decrementado corretamente na embalagem');

    // Verifica que movimentação não aparece no kardex do armazém
    const movsArmazem = almoxarifadoService.getMovimentacoes('armazem');
    const movsEmbalagem = almoxarifadoService.getMovimentacoes('embalagem');

    assert.strictEqual(movsEmbalagem.some(m => m.id === movSaidaEmb.id), true, 'Movimentação deve constar no kardex de embalagem');
    assert.strictEqual(movsArmazem.some(m => m.id === movSaidaEmb.id), false, 'Movimentação NÃO pode constar no kardex do armazém');
  });

  await t.test('3. Blindagem de Ordem de Serviço (O.S) e Registro Patrimonial Exclusivamente no Armazém', async () => {
    const itemAdmin = almoxarifadoService.getItem('TON-HP105', 'administrativo');
    assert.ok(itemAdmin, 'Item administrativo deve existir');

    // Tentativa indevida de atrelar O.S a uma saída de suprimento administrativo
    const movAdmin = await almoxarifadoService.registrarMovimentacao({
      itemId: itemAdmin.id,
      codigo: itemAdmin.codigo,
      tipo: 'SAIDA',
      quantidade: 1,
      usuario: 'Analista TI',
      numeroOs: '9999', // Não deve ser gravado
      equipamento: 'Impressora Almox',
      ativoTag: 'PAT-TI-01',
      motivo: 'Substituição de toner'
    });

    // A regra de negócio do almoxarifadoService deve blindar: somente armazém vincula O.S
    assert.strictEqual(movAdmin.area, 'administrativo', 'Área deve ser administrativo');
    assert.strictEqual(movAdmin.numeroOs, undefined, 'numeroOs deve ser sanitizado e rejeitado fora do armazém');
    assert.strictEqual(movAdmin.ativoTag, undefined, 'ativoTag deve ser sanitizado fora do armazém');

    // Agora registra saída com O.S no Armazém (válida e autorizada)
    const itemArmazem = almoxarifadoService.getItem('ROL-6204', 'armazem');
    assert.ok(itemArmazem, 'Item do armazém deve existir');

    const movArmazem = await almoxarifadoService.registrarMovimentacao({
      itemId: itemArmazem.id,
      codigo: itemArmazem.codigo,
      tipo: 'SAIDA',
      quantidade: 2,
      usuario: 'Mecânico Chefe',
      numeroOs: '1050',
      equipamento: 'Elevador de Canecas 01',
      ativoTag: 'PAT-MEC-01',
      motivo: 'Troca preventiva'
    });

    assert.strictEqual(movArmazem.area, 'armazem', 'Área deve ser armazem');
    assert.strictEqual(movArmazem.numeroOs, '1050', 'numeroOs deve ser aceito e gravado no armazém');
    assert.strictEqual(movArmazem.ativoTag, 'PAT-MEC-01', 'ativoTag deve ser registrado');

    // Consulta de O.S deve encontrar apenas movimentações do Armazém
    const movsOs1050 = almoxarifadoService.getMovimentacoesByOs('1050');
    assert.strictEqual(movsOs1050.length, 1, 'Deve retornar a movimentação da O.S #1050');
    assert.strictEqual(movsOs1050[0].codigo, 'ROL-6204');

    const movsOsFake = almoxarifadoService.getMovimentacoesByOs('9999');
    assert.strictEqual(movsOsFake.length, 0, 'Tentativa de busca por O.S sanitizada não deve retornar nada');
  });

  await t.test('4. Segregação e Independência de Permissões RBAC', () => {
    // Usuário Operador de Embalagem (somente embalagem)
    const userEmbalagem: User = {
      uid: 'user-emb-1',
      name: 'Operador Embalagem',
      username: 'op.embalagem',
      role: 'operador',
      permissions: {
        almoxarifado_embalagem: ['view', 'create', 'edit'],
      } as any,
    };

    // Usuário Operador de Armazém / Manutenção (somente armazem)
    const userArmazem: User = {
      uid: 'user-arm-1',
      name: 'Almoxarife Armazém',
      username: 'almoxarife.arm',
      role: 'operador',
      permissions: {
        almoxarifado_armazem: ['view', 'create', 'edit'],
      } as any,
    };

    // Validações do Usuário de Embalagem
    assert.strictEqual(hasPermission(userEmbalagem, 'almoxarifado_embalagem', 'view'), true, 'Usuário Embalagem deve acessar embalagem');
    assert.strictEqual(hasPermission(userEmbalagem, 'almoxarifado_armazem', 'view'), false, 'Usuário Embalagem NÃO pode acessar armazém');
    assert.strictEqual(hasPermission(userEmbalagem, 'almoxarifado_administrativo', 'view'), false, 'Usuário Embalagem NÃO pode acessar administrativo');
    // Portal geral 'almoxarifado' é acessível pois possui acesso a uma das áreas
    assert.strictEqual(hasPermission(userEmbalagem, 'almoxarifado', 'view'), true, 'Portal geral permite entrada se possuir alguma área');

    // Validações do Usuário de Armazém
    assert.strictEqual(hasPermission(userArmazem, 'almoxarifado_armazem', 'view'), true, 'Almoxarife Armazém acessa armazém');
    assert.strictEqual(hasPermission(userArmazem, 'almoxarifado_embalagem', 'view'), false, 'Almoxarife Armazém NÃO acessa embalagem');
    assert.strictEqual(hasPermission(userArmazem, 'almoxarifado_administrativo', 'view'), false, 'Almoxarife Armazém NÃO acessa administrativo');
  });
});
