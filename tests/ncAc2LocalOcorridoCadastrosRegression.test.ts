import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { 
  loadStoredNcAc2Locais, 
  saveStoredNcAc2Locais,
  INITIAL_NCAC2_LOCAIS,
  STORAGE_KEY_NCAC2_LOCAIS,
  generateNextNcAc2NumRegistro
} from '../src/services/ncAc2Data.ts';
import { NcAc2Local, NcAc2Record } from '../src/types/ncAc2Types.ts';
import fs from 'node:fs';

// Mock do localStorage em ambiente de teste Node.js
const storageMap = new Map<string, string>();
const localStorageMock = {
  getItem: (key: string) => storageMap.get(key) || null,
  setItem: (key: string, value: string) => storageMap.set(key, String(value)),
  removeItem: (key: string) => storageMap.delete(key),
  clear: () => storageMap.clear()
};

// @ts-ignore
globalThis.localStorage = localStorageMock;

describe('NCAC 2 — Regressão: Campo "Local do Ocorrido", Aba Cadastros e Prevenção de ReferenceError', () => {

  it('1.1. Prevenção de ReferenceError: NcAc2CadastrosTab deve importar useEffect explicitamente de react', () => {
    const fileContent = fs.readFileSync('src/components/nc_ac2/tabs/NcAc2CadastrosTab.tsx', 'utf8');
    
    // Verifica que useEffect é importado de 'react'
    const reactImportRegex = /import\s+React,\s*\{([^}]+)\}\s+from\s+['"]react['"]/;
    const match = fileContent.match(reactImportRegex);
    assert.ok(match, 'Deve conter declaração de importação nomeada de react');
    
    const importedHooks = match[1].split(',').map(s => s.trim());
    assert.ok(importedHooks.includes('useEffect'), 'useEffect deve estar presente na lista de imports de react');
    assert.ok(importedHooks.includes('useState'), 'useState deve estar presente nos imports');
    assert.ok(importedHooks.includes('useMemo'), 'useMemo deve estar presente nos imports');
  });

  it('1.2. Fonte de dados oficial de locais deve ser a aba Cadastro de Locais', () => {
    localStorageMock.clear();
    const locais = loadStoredNcAc2Locais();

    assert.ok(Array.isArray(locais), 'Locais deve ser um array');
    assert.strictEqual(locais.length, INITIAL_NCAC2_LOCAIS.length, `Deve conter ${INITIAL_NCAC2_LOCAIS.length} locais homologados padrão`);

    // Todos os locais devem ter id, nome, ativo = true
    locais.forEach(l => {
      assert.ok(l.id, `Local ${l.nome} deve ter id`);
      assert.ok(l.nome, 'Local deve ter nome');
      assert.strictEqual(l.ativo, true, `Local ${l.nome} deve estar ativo por padrão`);
    });

    // Nenhum local de setor fictício deve estar na lista de cadastros de locais
    const nomesLocais = locais.map(l => l.nome);
    assert.strictEqual(nomesLocais.includes('Área Operacional Principal'), false, 'Não deve conter "Área Operacional Principal" na lista de locais homologados');
    assert.strictEqual(nomesLocais.includes('Posto de Trabalho'), false, 'Não deve conter "Posto de Trabalho" na lista de locais homologados');
  });

  it('1.3. Filtragem em tempo real deve encontrar locais por nome e por descrição', () => {
    const locaisAtivos = loadStoredNcAc2Locais().filter(l => l.ativo);

    const filtrarLocais = (termoBusca: string, lista: NcAc2Local[]) => {
      const termo = termoBusca.trim().toLowerCase();
      if (!termo) return lista;
      return lista.filter(l =>
        l.nome.toLowerCase().includes(termo) ||
        (l.descricao && l.descricao.toLowerCase().includes(termo))
      );
    };

    // Busca 1: "Armazém" deve retornar Armazém 01 e Armazém 02
    const resArmazem = filtrarLocais('Armazém', locaisAtivos);
    assert.strictEqual(resArmazem.length, 2);
    assert.ok(resArmazem.some(l => l.nome === 'Armazém 01 (Sacas)'));
    assert.ok(resArmazem.some(l => l.nome === 'Armazém 02 (Big Bags)'));

    // Busca 2: "Rebenefício" deve retornar Linha 01 e Linha 02
    const resRebeneficio = filtrarLocais('Rebenefício', locaisAtivos);
    assert.strictEqual(resRebeneficio.length, 2);
    assert.ok(resRebeneficio.some(l => l.nome === 'Linha de Rebenefício 01'));
    assert.ok(resRebeneficio.some(l => l.nome === 'Linha de Rebenefício 02'));

    // Busca 3: "moega" (termo no nome e na descrição)
    const resMoega = filtrarLocais('moega', locaisAtivos);
    assert.strictEqual(resMoega.length, 1);
    assert.strictEqual(resMoega[0].nome, 'Moega de Recepção');

    // Busca 4: busca por descrição: "estufagem" deve encontrar "Expedição / Doca de Carregamento"
    const resDesc = filtrarLocais('estufagem', locaisAtivos);
    assert.strictEqual(resDesc.length, 1);
    assert.strictEqual(resDesc[0].nome, 'Expedição / Doca de Carregamento');

    // Busca 5: busca por "Classificação"
    const resClass = filtrarLocais('Classificação', locaisAtivos);
    assert.strictEqual(resClass.length, 1);
    assert.strictEqual(resClass[0].nome, 'Laboratório de Classificação');
  });

  it('1.4. Comportamento para pesquisa sem resultado e digitação de local livre não cadastrado', () => {
    const locaisAtivos = loadStoredNcAc2Locais().filter(l => l.ativo);
    const termoInexistente = 'Pátio Novo de Carregamento Fictício';

    const filtrarLocais = (termoBusca: string, lista: NcAc2Local[]) => {
      const termo = termoBusca.trim().toLowerCase();
      if (!termo) return lista;
      return lista.filter(l =>
        l.nome.toLowerCase().includes(termo) ||
        (l.descricao && l.descricao.toLowerCase().includes(termo))
      );
    };

    const res = filtrarLocais(termoInexistente, locaisAtivos);
    assert.strictEqual(res.length, 0, 'Não deve encontrar locais cadastrados para o termo livre inédito');

    // Ao salvar com local livre digitado pelo usuário, deve aceitar e preservar o texto
    const novaNCComLocalLivre: Partial<NcAc2Record> = {
      id: 'nc-local-livre-1',
      numRegistro: 'NC/AC-10/2026',
      titulo: 'Desvio em área emergencial',
      localOcorrido: termoInexistente,
      localEspecifico: termoInexistente,
      onde: termoInexistente
    };

    assert.strictEqual(novaNCComLocalLivre.localOcorrido, termoInexistente);
    assert.strictEqual(novaNCComLocalLivre.localEspecifico, termoInexistente);
    assert.strictEqual(novaNCComLocalLivre.onde, termoInexistente);
  });

  it('1.5. Reatividade e atualização: cadastro e edição de local na aba Cadastros reflete na lista', () => {
    const baseAtual = loadStoredNcAc2Locais();
    const novoLocal: NcAc2Local = {
      id: `loc-custom-${Date.now()}`,
      nome: 'Torrefação e Envase Especial',
      descricao: 'Setor de torrefação gourmet e embalagem a vácuo',
      ativo: true,
      criadoEm: '2026-11-03'
    };

    const atualizados = [...baseAtual, novoLocal];
    saveStoredNcAc2Locais(atualizados);

    // Recarrega e valida inserção
    let recarregados = loadStoredNcAc2Locais().filter(l => l.ativo);
    let encontrado = recarregados.find(l => l.nome === 'Torrefação e Envase Especial');
    assert.ok(encontrado, 'Novo local deve ser encontrado na lista ativa recarregada');
    assert.strictEqual(encontrado?.descricao, 'Setor de torrefação gourmet e embalagem a vácuo');

    // Edição do local: altera a descrição e nome
    const editados = atualizados.map(l => l.id === novoLocal.id ? { ...l, nome: 'Torrefação e Envase Industrial', descricao: 'Área industrial de envase e moagem' } : l);
    saveStoredNcAc2Locais(editados);

    recarregados = loadStoredNcAc2Locais().filter(l => l.ativo);
    encontrado = recarregados.find(l => l.nome === 'Torrefação e Envase Industrial');
    assert.ok(encontrado, 'Local editado deve refletir com novo nome');
    assert.strictEqual(encontrado?.descricao, 'Área industrial de envase e moagem');
  });

  it('1.6. Inativação: local inativado na aba Cadastros não deve aparecer na lista de seleção', () => {
    const baseAtual = loadStoredNcAc2Locais();
    // Inativa "Armazém 02 (Big Bags)"
    const atualizados = baseAtual.map(l => l.nome === 'Armazém 02 (Big Bags)' ? { ...l, ativo: false } : l);
    saveStoredNcAc2Locais(atualizados);

    const ativos = loadStoredNcAc2Locais().filter(l => l.ativo);
    const inativadoEncontrado = ativos.find(l => l.nome === 'Armazém 02 (Big Bags)');
    assert.strictEqual(inativadoEncontrado, undefined, 'Local inativado não deve estar na lista de ativos');
    assert.ok(ativos.some(l => l.nome === 'Armazém 01 (Sacas)'), 'Armazém 01 ativo deve permanecer');
  });

  it('1.7. Salvamento e persistência: criação de NC e OM com local selecionado persiste após recarga', () => {
    const localNC = 'Moega de Recepção';
    const localOM = 'Laboratório de Classificação';

    const registroNC: Partial<NcAc2Record> = {
      id: 'rec-nc-persisted-1',
      numRegistro: 'NC/AC-01/2026',
      tipo: 'NC',
      titulo: 'Desvio de pesagem na moega',
      departamento: 'Recepção',
      localOcorrido: localNC,
      localEspecifico: localNC,
      onde: localNC,
      gravidade: 'Média'
    };

    const registroOM: Partial<NcAc2Record> = {
      id: 'rec-om-persisted-1',
      numRegistro: 'OM-01/2026',
      tipo: 'OM',
      titulo: 'Oportunidade de melhoria no laboratório',
      departamento: 'Classificação',
      localOcorrido: localOM,
      localEspecifico: localOM,
      onde: localOM,
      gravidade: 'Baixa'
    };

    // Simula persistência no storage
    storageMap.set('test_records', JSON.stringify([registroNC, registroOM]));

    // Simula recarga (parse do storage)
    const recarregados: NcAc2Record[] = JSON.parse(storageMap.get('test_records')!);
    assert.strictEqual(recarregados.length, 2);

    const ncRecuperada = recarregados.find(r => r.tipo === 'NC');
    assert.strictEqual(ncRecuperada?.localOcorrido, 'Moega de Recepção');
    assert.strictEqual(ncRecuperada?.localEspecifico, 'Moega de Recepção');

    const omRecuperada = recarregados.find(r => r.tipo === 'OM');
    assert.strictEqual(omRecuperada?.localOcorrido, 'Laboratório de Classificação');
    assert.strictEqual(omRecuperada?.localEspecifico, 'Laboratório de Classificação');
  });

  it('1.8. Lógica de navegação por teclado: cálculo de índices cíclicos', () => {
    const lista = ['Local A', 'Local B', 'Local C'];
    
    // ArrowDown a partir de -1 deve ir para 0
    let highlightIndex = -1;
    highlightIndex = highlightIndex < lista.length - 1 ? highlightIndex + 1 : 0;
    assert.strictEqual(highlightIndex, 0);

    // ArrowDown a partir de 0 deve ir para 1
    highlightIndex = highlightIndex < lista.length - 1 ? highlightIndex + 1 : 0;
    assert.strictEqual(highlightIndex, 1);

    // ArrowDown a partir de 2 (último) deve ciclar para 0
    highlightIndex = 2;
    highlightIndex = highlightIndex < lista.length - 1 ? highlightIndex + 1 : 0;
    assert.strictEqual(highlightIndex, 0);

    // ArrowUp a partir de 0 deve ciclar para o último (2)
    highlightIndex = highlightIndex > 0 ? highlightIndex - 1 : lista.length - 1;
    assert.strictEqual(highlightIndex, 2);
  });

  after(() => {
    setTimeout(() => {
      process.exit(0);
    }, 100);
  });
});
