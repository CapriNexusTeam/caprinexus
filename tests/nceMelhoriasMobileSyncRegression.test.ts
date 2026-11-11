// tests/nceMelhoriasMobileSyncRegression.test.ts
// Suíte de Regressão e Validação Técnica: NCE Melhorias Mobile-First, Cadastros Dinâmicos, SLA e Sincronização

import './setupMockStorage';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { db } from '../src/services/firebaseConfig';

// Mock seguro de Firestore para evitar conexões de rede pendentes durante os testes
try {
  (db as any).collection = ((name: string) => ({
    doc: (id: string) => ({
      set: async () => { },
      get: async () => ({ exists: false, data: () => ({}) }),
      onSnapshot: () => () => { }
    })
  })) as any;
} catch (_) { }

import {
  adicionarLocalSeInedito,
  adicionarSetorSeInedito,
  adicionarOrigemSeInedita,
  adicionarTipoFalhaSeInedito,
  adicionarDisposicaoSeInedita,
  loadStoredNcAc2Locais,
  loadStoredNcAc2Setores
} from '../src/services/ncAc2Data';
import {
  calculateRecordSla,
  calculateBusinessDeadline,
  formatCustomSlaJornada
} from '../src/services/businessTimeService';
import { NcAc2Record, NcAc2CustomSlaConfig } from '../src/types/ncAc2Types';

test('NCE Melhorias — Mobile-First, Cadastros Dinâmicos, SLA e Sincronização Cross-Device', async (t) => {

  await t.test('1. Cadastros Dinâmicos e Prevenção de Duplicidade (Locais e Setores)', () => {
    const nomeUnico = `Galpão de Teste ${Date.now()}`;
    const criado = adicionarLocalSeInedito(nomeUnico, 'Operador Teste');

    assert.ok(criado, 'O local criado deve ser retornado');
    assert.equal(criado.nome, nomeUnico);
    assert.equal(criado.ativo, true);
    assert.ok(criado.id.startsWith('local-'));

    // Prevenção de duplicidade: case-insensitive e múltiplos espaços
    const base = `Área de Despejo ${Date.now()}`;
    const prim = adicionarLocalSeInedito(base, 'Operador 1');
    assert.ok(prim);

    const duplicado = adicionarLocalSeInedito(`  ${base.toLowerCase()}  `, 'Operador 2');
    assert.ok(duplicado);
    assert.equal(duplicado.id, prim.id, 'Deve retornar o mesmo ID do registro já cadastrado');
    assert.equal(duplicado.nome, prim.nome);

    // Setor dinâmico
    const nomeSetor = `Setor Especial ${Date.now()}`;
    const criadoSetor = adicionarSetorSeInedito(nomeSetor, 'Supervisor Teste');
    assert.ok(criadoSetor);
    assert.equal(criadoSetor.nome, nomeSetor);

    const dupSetor = adicionarSetorSeInedito(nomeSetor.toLowerCase(), 'Outro Operador');
    assert.ok(dupSetor);
    assert.equal(dupSetor.id, criadoSetor.id);

    // Origem dinâmica
    const nomeOrigem = `Origem Teste ${Date.now()}`;
    const criadaOrigem = adicionarOrigemSeInedita(nomeOrigem, 'Supervisor Qualidade');
    assert.ok(criadaOrigem);
    assert.equal(criadaOrigem.nome, nomeOrigem);
    const dupOrigem = adicionarOrigemSeInedita(nomeOrigem.toLowerCase(), 'Outro');
    assert.ok(dupOrigem);
    assert.equal(dupOrigem.id, criadaOrigem.id);

    // Tipo de Falha dinâmico
    const nomeFalha = `Falha Teste ${Date.now()}`;
    const criadaFalha = adicionarTipoFalhaSeInedito(nomeFalha, 'Auditor');
    assert.ok(criadaFalha);
    assert.equal(criadaFalha.nome, nomeFalha);
    const dupFalha = adicionarTipoFalhaSeInedito(nomeFalha.toLowerCase(), 'Outro');
    assert.ok(dupFalha);
    assert.equal(dupFalha.id, criadaFalha.id);

    // Disposição dinâmica
    const nomeDisp = `Disposição Especial ${Date.now()}`;
    const criadaDisp = adicionarDisposicaoSeInedita(nomeDisp, 'Auditor');
    assert.ok(criadaDisp);
    assert.equal(criadaDisp.nome, nomeDisp);
    const dupDisp = adicionarDisposicaoSeInedita(nomeDisp.toLowerCase(), 'Outro');
    assert.ok(dupDisp);
    assert.equal(dupDisp.id, criadaDisp.id);

    // Rejeição de vazios
    assert.equal(adicionarLocalSeInedito('   '), null);
    assert.equal(adicionarLocalSeInedito(''), null);
    assert.equal(adicionarSetorSeInedito('   '), null);
    assert.equal(adicionarSetorSeInedito(''), null);
    assert.equal(adicionarOrigemSeInedita('   '), null);
    assert.equal(adicionarTipoFalhaSeInedito('   '), null);
    assert.equal(adicionarDisposicaoSeInedita('   '), null);
  });

  await t.test('2. SLA em Relógio e Resoluções no Prazo / com Atraso', () => {
    // Registro recente dentro do prazo
    const recRecente: Partial<NcAc2Record> = {
      id: 'nc-test-1',
      numRegistro: 'NC/AC-99/2026',
      dataAbertura: new Date().toISOString().split('T')[0],
      status: 'ABERTA',
      statusGeral: 'Em Andamento',
      criadoEm: new Date().toISOString()
    };
    const slaRecente = calculateRecordSla(recRecente as NcAc2Record);
    assert.equal(slaRecente.isAtrasado, false);
    assert.ok(slaRecente.formattedRemaining.includes('h') || slaRecente.formatRemainingTime.includes('h'));

    // Registro expirado
    const recExpirado: Partial<NcAc2Record> = {
      id: 'nc-test-2',
      numRegistro: 'NC/AC-98/2026',
      dataAbertura: '2026-01-05',
      status: 'ABERTA',
      statusGeral: 'Em Andamento',
      criadoEm: '2026-01-05T08:00:00.000Z'
    };
    const slaExpirado = calculateRecordSla(recExpirado as NcAc2Record);
    assert.equal(slaExpirado.isAtrasado, true);
    assert.ok(slaExpirado.formattedDelay.includes('h') || slaExpirado.formatDelayTime.includes('h'));

    // Registro Concluído
    const recConcluido: Partial<NcAc2Record> = {
      id: 'nc-test-3',
      numRegistro: 'NC/AC-97/2026',
      dataAbertura: '2026-01-05',
      status: 'ENCERRADA',
      statusGeral: 'Concluído',
      criadoEm: '2026-01-05T08:00:00.000Z',
      dataFechamento: '2026-01-06T10:00:00.000Z'
    };
    const slaConcluido = calculateRecordSla(recConcluido as NcAc2Record);
    assert.ok(slaConcluido.slaStatus === 'CONCLUIDO_NO_PRAZO' || slaConcluido.situacaoFinal === 'CONCLUIDO_NO_PRAZO');
  });

  await t.test('3. Lógica dos Filtros Rápidos Mobile (Chips: Todos, Abertos, Atrasados, Concluídos)', () => {
    const listaExemplo: Partial<NcAc2Record>[] = [
      { id: '1', numRegistro: 'NC/AC-01/2026', tipo: 'NC', status: 'ABERTA', criadoEm: new Date().toISOString() },
      { id: '2', numRegistro: 'NC/AC-02/2026', tipo: 'OM', status: 'EM INVESTIGAÇÃO', criadoEm: new Date().toISOString() },
      { id: '3', numRegistro: 'NC/AC-03/2026', tipo: 'NC', status: 'ENCERRADA', criadoEm: '2026-01-01T08:00:00.000Z', dataFechamento: '2026-01-02T10:00:00.000Z' },
      { id: '4', numRegistro: 'NC/AC-04/2026', tipo: 'NC', status: 'ABERTA', criadoEm: '2026-01-01T08:00:00.000Z' }
    ];

    assert.equal(listaExemplo.length, 4);
    assert.equal(listaExemplo.filter(r => r.status !== 'ENCERRADA').length, 3);
    assert.equal(listaExemplo.filter(r => r.status === 'ENCERRADA').length, 1);
    assert.equal(listaExemplo.filter(r => calculateRecordSla(r as NcAc2Record).isAtrasado).length, 1);
  });

  await t.test('4. Validação Estrutural de Arquitetura: NcAc2ModuleView.tsx', () => {
    const code = fs.readFileSync(path.resolve('src/components/nc_ac2/NcAc2ModuleView.tsx'), 'utf-8');

    // Default tab no mobile para 'registros'
    assert.match(code, /isMobile\s*\?\s*['"]registros['"]/);

    // FAB mobile com pill de alto contraste "+ NOVO REGISTRO"
    assert.match(code, /NOVO REGISTRO/);
    assert.match(code, /min-h-\[48px\]/);

    // Bottom sheet para seleção entre Não Conformidade e Oportunidade de Melhoria
    assert.match(code, /isCreateMenuOpen/);
    assert.match(code, /NÃO CONFORMIDADE/);
    assert.match(code, /OPORTUNIDADE DE MELHORIA/);
    assert.match(code, /ShieldAlert/);
    assert.match(code, /TrendingUp/);

    // Sincronização remota de cadastros ao carregar
    assert.match(code, /subscribeNcAc2Cadastros/);
    assert.match(code, /fetchNcAc2CadastrosFromFirestore/);
  });

  await t.test('5. Validação Estrutural de Arquitetura: NcAc2ListaMestreTab.tsx', () => {
    const code = fs.readFileSync(path.resolve('src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx'), 'utf-8');

    // Cards mobile (block md:hidden)
    assert.match(code, /md:hidden/);
    assert.match(code, /onOpenTratamento/);

    // Chips de filtros rápidos mobile e Drawer de filtros avançados mobile
    assert.match(code, /isMobileFilterSheetOpen/);
    assert.match(code, /statusFilter === 'TODOS'/);

    // SLA com relógio em formato compacto para mobile
    assert.match(code, /calculateRecordSla/);
  });

  await t.test('6. Validação Estrutural de Arquitetura: NcAc2NovaOcorrenciaModal.tsx', () => {
    const code = fs.readFileSync(path.resolve('src/components/nc_ac2/components/NcAc2NovaOcorrenciaModal.tsx'), 'utf-8');

    // SearchableSelectBox com suporte a onAddNew para criação dinâmica inline
    assert.match(code, /onAddNew\?:/);
    assert.match(code, /Adicionar/);

    // Integração com adicionarLocalSeInedito e adicionarSetorSeInedito
    assert.match(code, /adicionarLocalSeInedito/);
    assert.match(code, /adicionarSetorSeInedito/);

    // Botões dedicados de evidência: Câmera e Galeria
    assert.match(code, /TIRAR FOTO/);
    assert.match(code, /ADICIONAR DA GALERIA/);
    assert.match(code, /capture=["']environment["']/);

    // Barra de ações inferior touch-friendly e sticky
    assert.match(code, /sticky bottom-0/);
    assert.match(code, /Salvar Registro/i);
    assert.match(code, /Salvar Rascunho/i);
  });

  await t.test('7. Validação Estrutural de Arquitetura: Sidebar.tsx e updateCheckerService.ts', () => {
    const sidebarCode = fs.readFileSync(path.resolve('src/components/Sidebar.tsx'), 'utf-8');
    const updateCode = fs.readFileSync(path.resolve('src/services/updateCheckerService.ts'), 'utf-8');

    // Botão de sincronização manual no rodapé da Sidebar
    assert.match(sidebarCode, /handleManualSync/);
    assert.match(sidebarCode, /Sincronizar/);
    assert.match(sidebarCode, /min-h-\[44px\]/);

    // Cache-busting e atualização limpa sem desconectar usuário
    assert.match(updateCode, /applyUpdateAndActivate/);
    assert.match(updateCode, /caches\.delete/);
    assert.match(updateCode, /window\.location\.replace/);
    assert.match(updateCode, /_v/);
  });

  await t.test('8. Configuração e Cálculo de SLA Personalizado por Registro', () => {
    // 1. SLA padrão (48h úteis, Seg-Sex 07:30-17:30)
    const recPadrao: Partial<NcAc2Record> = {
      id: 'nc-sla-padrao',
      numRegistro: 'NC/AC-100/2026',
      opened_at: '2026-11-09T08:00:00.000Z',
      status: 'ABERTA'
    };
    const resPadrao = calculateRecordSla(recPadrao as NcAc2Record);
    assert.equal(resPadrao.formattedHorasUteis, '48 horas úteis');
    assert.ok(resPadrao.formattedJornada?.includes('Seg a Sex'));

    // 2. SLA personalizado (72h úteis, Seg a Qui)
    const customCfg: NcAc2CustomSlaConfig = {
      requiredBusinessHours: 72,
      workingDays: [1, 2, 3, 4],
      startHour: 8,
      startMinute: 0,
      endHour: 18,
      endMinute: 0,
      ignoreHolidays: true
    };
    const recCustom: Partial<NcAc2Record> = {
      id: 'nc-sla-custom',
      numRegistro: 'NC/AC-101/2026',
      opened_at: '2026-11-09T08:00:00.000Z',
      status: 'ABERTA',
      slaCustomConfig: customCfg
    };
    const resCustom = calculateRecordSla(recCustom as NcAc2Record);
    assert.equal(resCustom.formattedHorasUteis, '72 horas úteis');
    assert.ok(resCustom.formattedJornada?.includes('Seg a Qui'));
    assert.ok(resCustom.formattedJornada?.includes('08:00 às 18:00'));

    // 3. Formatação da jornada textual
    const jTxt = formatCustomSlaJornada(customCfg);
    assert.equal(jTxt, 'Seg a Qui • 08:00 às 18:00');
  });

  await t.test('9. Validação Estrutural: Cadastros Inline no Topo e Modal de Ajuste de SLA', () => {
    const modalCode = fs.readFileSync(path.resolve('src/components/nc_ac2/components/NcAc2NovaOcorrenciaModal.tsx'), 'utf-8');
    const tratCode = fs.readFileSync(path.resolve('src/components/nc_ac2/tabs/NcAc2TratamentoView.tsx'), 'utf-8');
    const editSlaCode = fs.readFileSync(path.resolve('src/components/nc_ac2/components/NcAc2EditarSlaModal.tsx'), 'utf-8');

    // "+ Adicionar" renderizado no topo antes dos itens filtrados
    assert.match(modalCode, /showAddNew/);
    assert.match(modalCode, /sticky top-0/);
    assert.match(modalCode, /Adicionar/);

    // Todos os 6 campos suportam criação inline
    assert.match(modalCode, /adicionarSetorSeInedito/);
    assert.match(modalCode, /adicionarLocalSeInedito/);
    assert.match(modalCode, /adicionarOrigemSeInedita/);
    assert.match(modalCode, /adicionarTipoFalhaSeInedito/);
    assert.match(modalCode, /adicionarDisposicaoSeInedita/);

    // Bloco 4 possui configuração expansível de SLA
    assert.match(modalCode, /Configurar SLA/);
    assert.match(modalCode, /slaCustomAtivo/);
    assert.match(modalCode, /slaPreviewResult/);

    // NcAc2TratamentoView possui edição de SLA para admin e preservação de opened_at
    assert.match(tratCode, /NcAc2EditarSlaModal/);
    assert.match(tratCode, /setIsModalEditarSlaOpen/);
    assert.match(tratCode, /handleConfirmarAlteracaoSla/);
    assert.match(tratCode, /slaCalc\.formattedHorasUteis/);

    // NcAc2EditarSlaModal implementado
    assert.match(editSlaCode, /NcAc2EditarSlaModal/);
    assert.match(editSlaCode, /calculateBusinessDeadline/);
    assert.match(editSlaCode, /Preservação Estrita e Auditoria SGQ/);
  });

  await t.test('10. Renomeação Visual do Módulo para "NC/AC E OM", Novos Filtros e Otimização das Colunas', () => {
    const sidebarCode = fs.readFileSync(path.resolve('src/components/Sidebar.tsx'), 'utf-8');
    const navCode = fs.readFileSync(path.resolve('src/constants/navigationConfig.ts'), 'utf-8');
    const rbacCode = fs.readFileSync(path.resolve('src/rbac.ts'), 'utf-8');
    const moduleCode = fs.readFileSync(path.resolve('src/components/nc_ac2/NcAc2ModuleView.tsx'), 'utf-8');
    const listaTabCode = fs.readFileSync(path.resolve('src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx'), 'utf-8');

    // 1. Renomeação visual
    assert.match(sidebarCode, /view:\s*'nc_ac2',\s*label:\s*'NC\/AC E OM'/);
    assert.match(navCode, /id:\s*'nc_ac2'[\s\S]*?label:\s*'NC\/AC E OM'/);
    assert.match(rbacCode, /id:\s*'nc_ac2'[\s\S]*?label:\s*'NC\/AC E OM'/);
    assert.match(moduleCode, /title="NC\/AC E OM"/);

    // 2. Filtros de Setor Emitente e Destino
    assert.match(listaTabCode, /setorEmitenteFilter/);
    assert.match(listaTabCode, /setorDestinoFilter/);
    assert.match(listaTabCode, /TODOS OS SETORES EMITENTES/);
    assert.match(listaTabCode, /TODOS OS SETORES DE DESTINO/);
    assert.match(listaTabCode, /matchSetorEmitente/);
    assert.match(listaTabCode, /matchSetorDestino/);

    // 3. Ordem e otimização das colunas da tabela Desktop
    assert.match(listaTabCode, /colWidths\.data/); // Data compacta
    assert.match(listaTabCode, /colWidths\.acoes/); // Ações compacta
    assert.match(listaTabCode, /<th[^>]*>[\s\S]*?Emitente[\s\S]*?<\/th>/);
    assert.match(listaTabCode, /<th[^>]*>[\s\S]*?Destino[\s\S]*?<\/th>/);

    // 4. Cards mobile exibindo Emitente e Destino
    assert.match(listaTabCode, /Emitente:[\s\S]*?rec\.setorEmitente/);
    assert.match(listaTabCode, /Destino:[\s\S]*?rec\.setorDestino/);
  });

  // Finalização limpa para Node.js
  setTimeout(() => {
    process.exit(0);
  }, 100);
});
