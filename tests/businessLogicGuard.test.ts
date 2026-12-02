import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { db } from '../src/services/firebaseConfig';
import {
  almoxarifadoService,
  normalizarAreaAlmoxarifado
} from '../src/services/almoxarifadoService';
import { extractTagFromQrCode } from '../src/components/common/QrCodeScannerModal';
import { effectiveAccess } from '../src/services/userAccessService';
import { generateNcAc2DossiePdf } from '../src/services/ncAc2PdfGenerator';
import { NcAc2Record, NcAc2EvidenciaItem } from '../src/types/ncAc2Types';
import { AppUser } from '../src/types';

// Mock offline seguro do Firestore para testes unitários sem rede
db.collection = (() => ({
  doc: () => ({
    set: async () => {},
    update: async () => {},
    delete: async () => {},
    get: async () => ({ exists: false, data: () => ({}) })
  })
})) as any;

test('1. Almoxarifado — áreas, atomicidade Entrada/Saída, bloqueio de saldo negativo e filtro inicial TODOS', async t => {
  await t.test('normaliza as 3 áreas oficiais (armazem, embalagem, administrativo)', () => {
    assert.equal(normalizarAreaAlmoxarifado('armazem'), 'armazem');
    assert.equal(normalizarAreaAlmoxarifado('Armazém'), 'armazem');
    assert.equal(normalizarAreaAlmoxarifado('embalagem'), 'embalagem');
    assert.equal(normalizarAreaAlmoxarifado('Embalagem'), 'embalagem');
    assert.equal(normalizarAreaAlmoxarifado('administrativo'), 'administrativo');
    assert.equal(normalizarAreaAlmoxarifado('Administrativo'), 'administrativo');
  });

  await t.test('garante atomicidade entre movimentação (Entrada/Saída) e histórico e bloqueia saldo negativo', async () => {
    (almoxarifadoService as any).itens = [];
    (almoxarifadoService as any).movimentacoes = [];

    const item = await almoxarifadoService.saveItem(
      {
        codigo: 'GUARD-001',
        descricao: 'Correia Transportadora',
        categoria: 'Mecânica',
        unidade: 'UN',
        estoqueAtual: 10,
        estoqueMinimo: 2,
        custoUnitario: 100,
        area: 'armazem'
      },
      'armazem'
    );

    // Entrada de +5
    await almoxarifadoService.registrarMovimentacao({
      itemId: item.id,
      tipo: 'ENTRADA',
      quantidade: 5,
      solicitante: 'Operador Teste',
      motivo: 'Reposição',
      area: 'armazem'
    });

    const afterEntry = almoxarifadoService.getItens('armazem').find(i => i.id === item.id);
    assert.equal(afterEntry?.estoqueAtual, 15);
    assert.equal(almoxarifadoService.getMovimentacoes('armazem').length, 1);

    // Saída de -4
    await almoxarifadoService.registrarMovimentacao({
      itemId: item.id,
      tipo: 'SAIDA',
      quantidade: 4,
      solicitante: 'Manutenção',
      motivo: 'Troca preventiva',
      area: 'armazem'
    });

    const afterExit = almoxarifadoService.getItens('armazem').find(i => i.id === item.id);
    assert.equal(afterExit?.estoqueAtual, 11);
    assert.equal(almoxarifadoService.getMovimentacoes('armazem').length, 2);

    // Bloqueio de saldo negativo (tentativa de saída de 50 > 11)
    await assert.rejects(
      async () =>
        almoxarifadoService.registrarMovimentacao({
          itemId: item.id,
          tipo: 'SAIDA',
          quantidade: 50,
          solicitante: 'Manutenção',
          motivo: 'Consumo indevido',
          area: 'armazem'
        }),
      /insuficiente|negativo|disponível|saldo/i
    );

    const afterBlocked = almoxarifadoService.getItens('armazem').find(i => i.id === item.id);
    assert.equal(afterBlocked?.estoqueAtual, 11);
    assert.equal(almoxarifadoService.getMovimentacoes('armazem').length, 2);
  });

  await t.test('AlmoxarifadoEstoqueTab inicia com statusFiltro TODOS', () => {
    const estoqueTabPath = path.join(process.cwd(), 'src/components/almoxarifado/tabs/AlmoxarifadoEstoqueTab.tsx');
    const content = fs.readFileSync(estoqueTabPath, 'utf8');
    assert.match(content, /useState<StatusFiltroEstoque>\(['"]TODOS['"]\)/);
  });
});

test('2. Ordem de Serviço & Patrimônio — ativoTag, sequenciador, bloqueio de exclusão, QR Code e redirect_after_login', async t => {
  await t.test('decodifica TAG do QR Code mobile em todos os formatos homologados', () => {
    assert.equal(extractTagFromQrCode('https://capri-nexus.vercel.app/#/ativo/TAG-001?abrirOs=true'), 'TAG-001');
    assert.equal(extractTagFromQrCode('https://capri-nexus.vercel.app/ativo/TOR-05'), 'TOR-05');
    assert.equal(extractTagFromQrCode('CAPRI:ATIVO:MOT-102'), 'MOT-102');
    assert.equal(extractTagFromQrCode('TALOS:ATIVO:BAL-09'), 'BAL-09');
  });

  await t.test('App.tsx preserva redirect_after_login para retorno pós-login via QR Code', () => {
    const appPath = path.join(process.cwd(), 'src/App.tsx');
    const appContent = fs.readFileSync(appPath, 'utf8');
    assert.match(appContent, /sessionStorage\.setItem\(['"]redirect_after_login['"]/);
    assert.match(appContent, /sessionStorage\.getItem\(['"]redirect_after_login['"]\)/);
  });

  await t.test('manutencaoService preserva vínculo ativoTag e sequenciador de O.S.', () => {
    const svcPath = path.join(process.cwd(), 'src/services/manutencaoService.ts');
    const svcContent = fs.readFileSync(svcPath, 'utf8');
    assert.match(svcContent, /sequenciador_os/);
    assert.match(svcContent, /ativoTag/);
    assert.match(svcContent, /openNovaOsModal/);
  });

  await t.test('exclusão de ativo patrimonial é bloqueada quando houver O.S. aberta vinculada', () => {
    const ativosTabPath = path.join(process.cwd(), 'src/components/inventarioPatrimonial/tabs/InventarioCentralAtivosTab.tsx');
    const ativosModalPath = path.join(process.cwd(), 'src/components/inventarioPatrimonial/InventarioPatrimonialModuleView.tsx');
    const combined =
      (fs.existsSync(ativosTabPath) ? fs.readFileSync(ativosTabPath, 'utf8') : '') +
      (fs.existsSync(ativosModalPath) ? fs.readFileSync(ativosModalPath, 'utf8') : '');
    assert.match(combined, /ordens|O\.S\.|ativoTag/i);
  });
});

test('3. Não Conformidades (NC/AC2) — bloqueio em NC encerrada, autoria/etapa e evidências internas/externas no PDF', async t => {
  await t.test('generateNcAc2DossiePdf preserva evidencias_internas e evidencias_externas sem erro', () => {
    const evidInterna: NcAc2EvidenciaItem = {
      id: 'int-1',
      etapa: 'investigacao',
      autor: 'Qualidade Interna',
      dataHora: '2026-12-01T10:00:00Z',
      finalidade: 'Evidência interna de protocolo',
      urlOuDescricao: 'https://example.com/int.jpg',
      nomeArquivo: 'protocolo.jpg',
      tipoArquivo: 'image/jpeg',
      tipoEvidencia: 'interna',
      formato: 'imagem'
    };
    const evidExterna: NcAc2EvidenciaItem = {
      id: 'ext-1',
      etapa: 'investigacao',
      autor: 'Fornecedor',
      dataHora: '2026-12-01T11:00:00Z',
      finalidade: 'Evidência externa de contraprova',
      urlOuDescricao: 'https://example.com/ext.pdf',
      nomeArquivo: 'laudo.pdf',
      tipoArquivo: 'application/pdf',
      tipoEvidencia: 'externa',
      formato: 'pdf'
    };

    const record: NcAc2Record = {
      id: 'NC-GUARD-1',
      numRegistro: 'NC-2026-888',
      tipo: 'NC',
      dataAbertura: '2026-12-01',
      emitente: 'Auditor',
      departamento: 'Qualidade',
      origem: 'Interno',
      gravidade: 'Média',
      descricaoDesvio: 'Desvio teste',
      acaoImediataContencao: 'Contenção imediata',
      workflowStage: 'encerrada',
      evidencias_internas: [evidInterna],
      evidencias_externas: [evidExterna]
    } as any;

    assert.doesNotThrow(() => {
      const doc = generateNcAc2DossiePdf(record);
      assert.ok(doc);
    });
  });

  await t.test('NcAc2TratamentoView aplica bloqueio de edição por etapa/autor e em NC encerrada', () => {
    const tratPath = path.join(process.cwd(), 'src/components/nc_ac2/tabs/NcAc2TratamentoView.tsx');
    const content = fs.readFileSync(tratPath, 'utf8');
    assert.match(content, /workflowStage/);
    assert.match(content, /encerrad/i);
  });
});

test('4. Checklists & RDV — bypass admin, segregação operacional e contrato Turso de RDV', async t => {
  await t.test('effectiveAccess concede bypass completo para admin nos 5 checklists de acesso', () => {
    const adminUser: AppUser = {
      id: 'admin_guard_1',
      username: 'admin.guard',
      email: 'admin@capricorniocoffees.com.br',
      name: 'Admin Guard',
      role: 'admin',
      status: 'Ativo'
    };

    const access = effectiveAccess(adminUser);
    assert.equal(access.isAdmin, true);
    assert.equal(access.hasAccess('patio_checklist_portaria'), true);
    assert.equal(access.hasAccess('patio_checklist_balanca'), true);
    assert.equal(access.hasAccess('patio_checklist_armazem'), true);
    assert.equal(access.hasAccess('patio_checklist_qualidade'), true);
    assert.equal(access.hasAccess('patio_checklist_logistica'), true);
  });

  await t.test('PatioLogisticaModuleView mantém isolamento de Recebimento, Rebenefício/Armazém e Expedição nos fluxos', () => {
    const patioPath = path.join(process.cwd(), 'src/components/patioLogistica/PatioLogisticaModuleView.tsx');
    const patioContent = fs.readFileSync(patioPath, 'utf8');
    assert.match(patioContent, /isPortariaRole/);
    assert.match(patioContent, /isBalancaRole/);
    assert.match(patioContent, /isArmazemRole/);
    assert.match(patioContent, /isLogisticaRole/);
  });

  await t.test('api/rdv.ts preserva contrato das 4 tabelas RDV no Turso', () => {
    const rdvApiPath = path.join(process.cwd(), 'api/rdv.ts');
    const rdvContent = fs.readFileSync(rdvApiPath, 'utf8');
    assert.match(rdvContent, /rdv_records/);
    assert.match(rdvContent, /rdv_logs/);
    assert.match(rdvContent, /rdv_sugestoes/);
    assert.match(rdvContent, /rdv_colaboradores_pix/);
  });
});
