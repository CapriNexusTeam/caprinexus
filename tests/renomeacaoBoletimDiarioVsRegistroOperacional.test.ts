import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';

test('Renomeação de Registro Operacional (Produtividade) para Boletim Diário e Preservação do Registro Operacional (Setores)', async (t) => {
  const rootDir = process.cwd();

  await t.test('1. Sidebar.tsx — MENU_ITEMS_CONFIG com Boletim Diário e Registro Operacional distintos', () => {
    const sidebarPath = path.join(rootDir, 'src/components/Sidebar.tsx');
    const sidebarContent = fs.readFileSync(sidebarPath, 'utf8');

    // 1.1 boletim_producao deve ter label "Boletim Diário"
    assert.match(
      sidebarContent,
      /\{\s*view:\s*'boletim_producao',\s*label:\s*'Boletim Diário'/,
      'Sidebar deve exibir "Boletim Diário" para boletim_producao'
    );

    // 1.2 produtividade_operacional deve continuar com label "Registro Operacional"
    assert.match(
      sidebarContent,
      /\{\s*view:\s*'produtividade_operacional',\s*label:\s*'Registro Operacional'/,
      'Sidebar deve continuar exibindo "Registro Operacional" para produtividade_operacional'
    );
  });

  await t.test('2. navigationConfig.ts — Source of Truth central de navegação', () => {
    const navPath = path.join(rootDir, 'src/constants/navigationConfig.ts');
    const navContent = fs.readFileSync(navPath, 'utf8');

    // 2.1 boletim_producao deve ter label "Boletim Diário"
    assert.match(
      navContent,
      /id:\s*'boletim_producao'[\s\S]*?label:\s*'Boletim Diário'/,
      'navigationConfig deve configurar "Boletim Diário" para boletim_producao'
    );

    // 2.2 Rota preservada
    assert.match(
      navContent,
      /id:\s*'boletim_producao'[\s\S]*?route:\s*'\/boletim_producao'/,
      'Rota /boletim_producao deve ser preservada'
    );

    // 2.3 Rota de produtividade_operacional preservada
    assert.match(
      navContent,
      /id:\s*'produtividade_operacional'[\s\S]*?route:\s*'\/produtividade_operacional'/,
      'Rota /produtividade_operacional deve ser preservada'
    );
  });

  await t.test('3. rbac.ts — Matriz de permissões e Gestão de Usuários', () => {
    const rbacPath = path.join(rootDir, 'src/rbac.ts');
    const rbacContent = fs.readFileSync(rbacPath, 'utf8');

    // 3.1 boletim_producao na matriz SYSTEM_MODULES deve ser "Boletim Diário"
    assert.match(
      rbacContent,
      /id:\s*'boletim_producao'[\s\S]*?label:\s*'Boletim Diário'/,
      'rbac.ts deve exibir "Boletim Diário" na matriz de permissões para boletim_producao'
    );
  });

  await t.test('4. WarehouseModuleView.tsx — Banner e UI do Boletim Diário', () => {
    const warehousePath = path.join(rootDir, 'src/components/warehouse/WarehouseModuleView.tsx');
    const warehouseContent = fs.readFileSync(warehousePath, 'utf8');

    // 4.1 Título do banner deve ser "Boletim Diário"
    assert.match(
      warehouseContent,
      /title="Boletim Diário"/,
      'ModuleBanner em WarehouseModuleView deve ter title="Boletim Diário"'
    );

    // 4.2 Botão contextual flutuante
    assert.match(
      warehouseContent,
      /Novo Boletim Diário/,
      'Botão flutuante deve indicar "Novo Boletim Diário"'
    );
  });

  await t.test('5. ProdutividadeOperacionalModuleView.tsx — Preservação dos 4 setores do Registro Operacional', () => {
    const prodPath = path.join(rootDir, 'src/components/produtividadeOperacional/ProdutividadeOperacionalModuleView.tsx');
    const prodContent = fs.readFileSync(prodPath, 'utf8');

    // 5.1 Título deve continuar "REGISTRO OPERACIONAL"
    assert.match(
      prodContent,
      /title="REGISTRO OPERACIONAL"/,
      'ProdutividadeOperacionalModuleView deve manter title="REGISTRO OPERACIONAL"'
    );

    // 5.2 Preservação dos 4 setores (Recebimento, Rebenefício, Expedição, Embalagem)
    assert.match(prodContent, /id:\s*'recebimento'[\s\S]*?nome:\s*'Recebimento'/, 'Setor Recebimento deve ser preservado');
    assert.match(prodContent, /id:\s*'rebeneficio'[\s\S]*?nome:\s*'Rebenefício'/, 'Setor Rebenefício deve ser preservado');
    assert.match(prodContent, /id:\s*'expedicao'[\s\S]*?nome:\s*'Expedição'/, 'Setor Expedição deve ser preservado');
    assert.match(prodContent, /id:\s*'embalagem'[\s\S]*?nome:\s*'Embalagem'/, 'Setor Embalagem deve ser preservado');
  });

  await t.test('6. sessionRestoreService.ts e backupCatalog.ts — Sincronização e Nomenclatura Amigável', () => {
    const restorePath = path.join(rootDir, 'src/services/sessionRestoreService.ts');
    const restoreContent = fs.readFileSync(restorePath, 'utf8');
    assert.match(
      restoreContent,
      /boletim_producao:\s*'Boletim Diário'/,
      'sessionRestoreService deve nomear boletim_producao como "Boletim Diário"'
    );

    const backupPath = path.join(rootDir, 'src/services/backupCatalog.ts');
    const backupContent = fs.readFileSync(backupPath, 'utf8');
    assert.match(
      backupContent,
      /key:\s*'boletim_producao'[\s\S]*?label:\s*'Boletim Diário \(Turso SQL\)'/,
      'backupCatalog deve nomear boletim_producao como "Boletim Diário (Turso SQL)"'
    );
  });
});
