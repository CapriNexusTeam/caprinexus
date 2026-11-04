// tests/ncAc2DraftCadastrosLinkPermissoesRegression.test.ts
// Testes automatizados para:
// 1. Rascunho persistente na abertura de NC e OM (salvar e voltar de onde parou)
// 2. Sincronização em tempo real de cadastros, dropdown padronizado com rolagem no quadrado e ordem alfabética
// 3. Compartilhamento via Deep Link direto com abertura na etapa atual
// 4. Permissões de edição restritas ao emitente/admin/responsável e histórico auditado de alterações

import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

test('Regressão: NCAC 2 — Rascunho, Cadastros em Tempo Real, Deep Link e Histórico de Permissões', async (t) => {
  const modalFile = path.resolve('src/components/nc_ac2/components/NcAc2NovaOcorrenciaModal.tsx');
  const cadastrosTabFile = path.resolve('src/components/nc_ac2/tabs/NcAc2CadastrosTab.tsx');
  const moduleViewFile = path.resolve('src/components/nc_ac2/NcAc2ModuleView.tsx');
  const listaMestreFile = path.resolve('src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx');
  const tratamentoFile = path.resolve('src/components/nc_ac2/tabs/NcAc2TratamentoView.tsx');
  const typesFile = path.resolve('src/types/ncAc2Types.ts');

  assert.ok(fs.existsSync(modalFile), 'NcAc2NovaOcorrenciaModal deve existir');
  assert.ok(fs.existsSync(cadastrosTabFile), 'NcAc2CadastrosTab deve existir');
  assert.ok(fs.existsSync(moduleViewFile), 'NcAc2ModuleView deve existir');
  assert.ok(fs.existsSync(listaMestreFile), 'NcAc2ListaMestreTab deve existir');
  assert.ok(fs.existsSync(tratamentoFile), 'NcAc2TratamentoView deve existir');
  assert.ok(fs.existsSync(typesFile), 'ncAc2Types deve existir');

  const modalCode = fs.readFileSync(modalFile, 'utf-8');
  const cadastrosCode = fs.readFileSync(cadastrosTabFile, 'utf-8');
  const moduleCode = fs.readFileSync(moduleViewFile, 'utf-8');
  const listaMestreCode = fs.readFileSync(listaMestreFile, 'utf-8');
  const tratamentoCode = fs.readFileSync(tratamentoFile, 'utf-8');
  const typesCode = fs.readFileSync(typesFile, 'utf-8');

  await t.test('1. Sistema de rascunho persistente para abertura de NC e OM (Salvar onde parou)', () => {
    assert.match(modalCode, /capri_ncac2_draft_/, 'Deve utilizar chave de rascunho baseada no tipo');
    assert.match(modalCode, /salvarRascunho/, 'Deve possuir função para salvar rascunho');
    assert.match(modalCode, /descartarRascunho/, 'Deve possuir função para descartar rascunho');
    assert.match(modalCode, /Rascunho recuperado/, 'Deve exibir banner visual de rascunho recuperado');
    assert.match(modalCode, /Salvar Rascunho/, 'Deve conter botão explícito para salvar rascunho');
    assert.match(modalCode, /localStorage\.removeItem\(draftKey\)/, 'Deve limpar o rascunho após o envio bem-sucedido');
  });

  await t.test('2. Sincronização em tempo real de cadastros e ordenação alfabética por padrão', () => {
    // Sincronização via evento
    assert.match(cadastrosCode, /onSaveOrigens/, 'CadastrosTab deve suportar onSaveOrigens');
    assert.match(moduleCode, /capri_ncac2_cadastros_updated/, 'ModuleView deve escutar evento de atualização de cadastros');
    assert.match(modalCode, /capri_ncac2_cadastros_updated/, 'NovaOcorrenciaModal deve escutar evento de atualização de cadastros');

    // Ordem alfabética por padrão
    assert.match(cadastrosCode, /sort\(\(a,\s*b\)\s*=>\s*\(a\.nome\s*\|\|\s*''\)\.localeCompare/, 'CadastrosTab deve ordenar itens alfabeticamente');
    assert.match(modalCode, /localeCompare\(.*,\s*['"]pt-BR['"]/, 'Modal deve ordenar setores, locais e origens alfabeticamente');
  });

  await t.test('3. Modelo idêntico de lista suspensa com rolagem no quadrado para Setor Emitente, Destino, Local e Origem', () => {
    assert.match(modalCode, /const SearchableSelectBox/, 'Modal deve definir componente de lista suspensa SearchableSelectBox');
    assert.match(modalCode, /max-h-56\s+overflow-y-auto\s+overscroll-contain/, 'Lista suspensa deve permitir rolagem interna no quadrado');
    assert.match(modalCode, /<SearchableSelectBox[^>]*label="Setor Emitente"/, 'Setor Emitente deve usar SearchableSelectBox');
    assert.match(modalCode, /<SearchableSelectBox[^>]*label="Setor Destino/, 'Setor Destino deve usar SearchableSelectBox');
    assert.match(modalCode, /<SearchableSelectBox[^>]*label="Local do Ocorrido"/, 'Local do Ocorrido deve usar SearchableSelectBox');
    assert.match(modalCode, /<SearchableSelectBox[^>]*label="Origem do Desvio"/, 'Origem do Desvio deve usar SearchableSelectBox');
  });

  await t.test('4. Compartilhamento via Deep Link direto com rota e estado', () => {
    assert.match(listaMestreCode, /Copiar Link de Compartilhamento/, 'Lista Mestre deve ter opção de copiar link no menu de ações');
    assert.match(tratamentoCode, /Compartilhar Link/, 'TratamentoView deve ter botão de compartilhar link no cabeçalho');
    assert.match(tratamentoCode, /#\/nc_ac2\?ncId=/, 'TratamentoView deve gerar link direto da ocorrência');
    assert.match(moduleCode, /sp\.get\(['"]ncId['"]\)/, 'ModuleView deve extrair ncId da URL e abrir diretamente na tratativa');
  });

  await t.test('5. Permissão de edição restrita (Admin, Emitente ou Responsável) e histórico de alterações auditado', () => {
    assert.match(typesCode, /interface NcAc2HistoricoAlteracaoItem/, 'ncAc2Types deve definir interface de histórico de alterações');
    assert.match(typesCode, /historicoAlteracoes\?: NcAc2HistoricoAlteracaoItem\[\]/, 'NcAc2Record deve conter campo historicoAlteracoes');
    assert.match(tratamentoCode, /podeEditarAbertura/, 'TratamentoView deve validar permissão de edição da abertura');
    assert.match(tratamentoCode, /podeEditarTratamento/, 'TratamentoView deve validar permissão de condução do tratamento');
    assert.match(tratamentoCode, /registrarHistoricoAlteracao/, 'TratamentoView deve registrar histórico com usuário e data/hora');
    assert.match(tratamentoCode, /Histórico de Alterações e Responsabilidade/, 'TratamentoView deve exibir interface visual de histórico');
  });
});

