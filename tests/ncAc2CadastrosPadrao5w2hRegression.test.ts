import { test, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Refatoração Técnica: NC e Melhorias — Cadastro no Modelo Padrão 5W2H', () => {
  const cadastrosTabPath = path.resolve('src/components/nc_ac2/tabs/NcAc2CadastrosTab.tsx');
  const planoTabPath = path.resolve('src/components/planoAcao/tabs/PlanoCadastrosTab.tsx');
  const content = fs.readFileSync(cadastrosTabPath, 'utf-8');
  const planoContent = fs.readFileSync(planoTabPath, 'utf-8');

  it('1. Deve conter as 5 categorias oficiais centralizadas na mesma interface padronizada', () => {
    assert.match(content, /key:\s*'setores'/);
    assert.match(content, /title:\s*'SETORES'/);
    assert.match(content, /key:\s*'locais'/);
    assert.match(content, /title:\s*'LOCAIS'/);
    assert.match(content, /key:\s*'origens'/);
    assert.match(content, /title:\s*'ORIGEM'/);
    assert.match(content, /key:\s*'disposicoes'/);
    assert.match(content, /title:\s*'DISPOSIÇÃO'/);
    assert.match(content, /key:\s*'tipos_falha'/);
    assert.match(content, /title:\s*'TIPO DE FALHA'/);
  });

  it('2. Deve aplicar o mesmo modelo visual do cabeçalho de coluna do 5W2H (Azul Royal bg-[#1b5e91])', () => {
    assert.match(content, /bg-\[#1b5e91\]/);
    assert.match(content, /font-extrabold\s+text-sm\s+tracking-wide\s+text-white\s+uppercase/);
    assert.match(content, /bg-white\/20\s+px-2\.5\s+py-0\.5\s+rounded-full\s+text-white/);
  });

  it('3. Deve conter a barra de inclusão rápida no topo de cada coluna com input "+ Adicionar {singular}..." e botão com Plus', () => {
    assert.match(content, /\+ Adicionar \$\{col\.singular\.toLowerCase\(\)\}\.\.\./);
    assert.match(content, /bg-indigo-600\s+hover:bg-indigo-700/);
    assert.match(content, /<Plus\s+className="w-4 h-4"\s*\/>/);
  });

  it('4. Deve ordenar os itens estritamente em ordem alfabética por padrão em todas as 5 categorias', () => {
    assert.match(content, /localeCompare\(b\.nome\s*\|\|\s*'',\s*'pt-BR',\s*\{\s*sensitivity:\s*'base'\s*\}\)/);
  });

  it('5. Deve implementar o mesmo padrão de proteção por cadeado individual (Lock / Unlock) do 5W2H', () => {
    assert.match(content, /const \[unlockedItems, setUnlockedItems\] = useState<Set<string>>/);
    assert.match(content, /<Unlock\s+className="w-3\.5 h-3\.5 stroke-\[2\.2\]"\s*\/>/);
    assert.match(content, /<Lock\s+className="w-3\.5 h-3\.5 stroke-\[2\.2\]"\s*\/>/);
  });

  it('6. Deve suportar edição inline com botões Check e X, e atalhos Enter e Escape', () => {
    assert.match(content, /if \(e\.key === 'Enter'\) handleSaveEdit\(\)/);
    assert.match(content, /if \(e\.key === 'Escape'\) handleCancelEdit\(\)/);
    assert.match(content, /<Check\s+className="w-3\.5 h-3\.5 stroke-\[2\.5\]"\s*\/>/);
    assert.match(content, /<X\s+className="w-3\.5 h-3\.5"\s*\/>/);
  });

  it('7. Deve remover as colunas fixas/largas anteriores da tabela (Descrição / Escopo, Ocorrências em tabela)', () => {
    assert.doesNotMatch(content, /<th[^>]*>Descrição \/ Escopo<\/th>/);
    assert.doesNotMatch(content, /<th[^>]*>Nome \/ Identificação<\/th>/);
    assert.doesNotMatch(content, /<th[^>]*>Ocorrências<\/th>/);
  });

  it('8. Deve proteger registros históricos contra exclusão física (oferecer Inativação quando houver vínculos)', () => {
    assert.match(content, /countItemReferences/);
    assert.match(content, /Item com Registros Históricos/);
    assert.match(content, /Inativar Item/);
  });

  it('9. Não deve ter abas superiores redundantes para navegar individualmente, renderizando o grid de 5 colunas diretamente', () => {
    assert.doesNotMatch(content, /Todas as Categorias/);
    assert.match(content, /xl:grid-cols-5/);
  });

  it('10. Deve manter import explícito de useEffect e hooks de React para prevenir ReferenceError', () => {
    assert.match(content, /import\s+React,\s*\{\s*useState,\s*useMemo,\s*useEffect\s*\}\s*from\s*'react';/);
  });
});
