// tests/nuvemIdeiasRegression.test.ts
// Testes automatizados do módulo Nuvem de Ideias: normalização de status, campos do cadastro, extensibilidade de setores e benefícios e semântica de ícones

import { describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { 
  normalizarStatusIdeia, 
  STATUS_CONFIG, 
  SETORES_PADRAO, 
  BENEFICIOS_PADRAO 
} from '../src/components/nuvemIdeias/types';
import { NuvemIdeiaItem } from '../src/types';

describe('Nuvem de Ideias — Normalização, Extensibilidade e Semântica Visual', () => {

  it('1. Normalização de Status de Ideias', () => {
    assert.strictEqual(normalizarStatusIdeia('NOVA'), 'NOVA');
    assert.strictEqual(normalizarStatusIdeia('EM_ANALISE'), 'EM_ANALISE');
    assert.strictEqual(normalizarStatusIdeia('APROVADA'), 'APROVADA');
    assert.strictEqual(normalizarStatusIdeia('EM_IMPLANTACAO'), 'EM_IMPLANTACAO');
    assert.strictEqual(normalizarStatusIdeia('IMPLEMENTADA'), 'IMPLEMENTADA');
    assert.strictEqual(normalizarStatusIdeia('APLICADA'), 'IMPLEMENTADA'); // Legado normaliza para IMPLEMENTADA
    assert.strictEqual(normalizarStatusIdeia('RECUSADA'), 'NAO_APROVADA'); // Legado normaliza para NAO_APROVADA
    assert.strictEqual(normalizarStatusIdeia(undefined as any), 'NOVA');

    // Valida que todos os status canônicos possuem configuração de cor e label
    for (const status of ['NOVA', 'EM_ANALISE', 'APROVADA', 'EM_IMPLANTACAO', 'IMPLEMENTADA', 'NAO_APROVADA'] as const) {
      assert.ok(STATUS_CONFIG[status], `Configuração ausente para status ${status}`);
      assert.ok(STATUS_CONFIG[status].label, `Label ausente para status ${status}`);
    }
  });

  it('2. Extensibilidade de Setores e Benefícios sem duplicatas', () => {
    // Setores padrão oficiais
    assert.ok(SETORES_PADRAO.includes('Armazém'));
    assert.ok(SETORES_PADRAO.includes('Rebenefício / Silos'));
    assert.ok(SETORES_PADRAO.includes('Manutenção e Engenharia'));

    // Adição de novo setor customizado
    const customSetores = ['Torrefação e Laboratório Especial'];
    const availableSetores = Array.from(new Set([...SETORES_PADRAO, ...customSetores]));
    assert.ok(availableSetores.includes('Torrefação e Laboratório Especial'));
    assert.strictEqual(availableSetores.length, SETORES_PADRAO.length + 1);

    // Benefícios padrão oficiais
    assert.ok(BENEFICIOS_PADRAO.includes('Segurança e Ergonomia'));
    assert.ok(BENEFICIOS_PADRAO.includes('Produtividade e Agilidade'));
    assert.ok(BENEFICIOS_PADRAO.includes('Qualidade e Padronização'));

    // Adição de novo benefício customizado
    const customBeneficios = ['Redução da Pegada de Carbono'];
    const availableBeneficios = Array.from(new Set([...BENEFICIOS_PADRAO, ...customBeneficios]));
    assert.ok(availableBeneficios.includes('Redução da Pegada de Carbono'));
    assert.strictEqual(availableBeneficios.length, BENEFICIOS_PADRAO.length + 1);
  });

  it('3. Estrutura e integridade do contrato de dados da ideia', () => {
    const novaIdeia: NuvemIdeiaItem = {
      id: 'ideia-test-1',
      titulo: 'Instalação de sensor de nível no silo pulmão 3',
      autor: 'Carlos Eduardo',
      setor: 'Rebenefício / Silos',
      beneficioEsperado: 'Produtividade e Agilidade',
      problema: 'O silo transborda quando o operador está no chão de fábrica',
      ideia: 'Instalar alarme sonoro e sensor de nível óptico acoplado ao CLP',
      status: 'NOVA',
      data: '2026-10-29',
      createdAt: '2026-10-29T13:00:00.000Z'
    };

    assert.strictEqual(novaIdeia.autor, 'Carlos Eduardo');
    assert.strictEqual(novaIdeia.status, 'NOVA');
    assert.ok(novaIdeia.titulo.length > 5);
    assert.ok(novaIdeia.problema.length > 10);
    assert.ok(novaIdeia.ideia.length > 10);
  });

  it('4. Conformidade de Ícones Semânticos (Sem Sparkles ou Estrelas decorativas)', () => {
    const dirNuvem = path.resolve(process.cwd(), 'src/components/nuvemIdeias');
    
    function scanDir(dir: string): string[] {
      let results: string[] = [];
      const list = fs.readdirSync(dir);
      for (const file of list) {
        const fullPath = path.join(dir, file);
        const stat = fs.statSync(fullPath);
        if (stat && stat.isDirectory()) {
          results = results.concat(scanDir(fullPath));
        } else if (file.endsWith('.tsx') || file.endsWith('.ts')) {
          results.push(fullPath);
        }
      }
      return results;
    }

    const files = scanDir(dirNuvem);
    for (const f of files) {
      const content = fs.readFileSync(f, 'utf8');
      assert.ok(
        !content.includes('Sparkles'),
        `O arquivo ${path.basename(f)} ainda contém referência ao ícone Sparkles (proibido pela Regra 10 do AGENTS.md)`
      );
      assert.ok(
        !content.includes('<Star ') && !content.includes('<Star/'),
        `O arquivo ${path.basename(f)} contém ícone de estrela decorativa`
      );
    }
  });
});
