import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { obterIdentificacaoAnalisePorques } from '../src/services/ncAc2Data';

describe('NC/AC2 — Remoção da opção de 3 Porquês (apenas 5 Porquês para novos preenchimentos e edições)', () => {
  it('1. NcAc2TratamentoView.tsx remove seletor/opção de 3 Porquês e define 5 Porquês como padrão único', () => {
    const viewPath = path.join(
      process.cwd(),
      'src',
      'components',
      'nc_ac2',
      'tabs',
      'NcAc2TratamentoView.tsx'
    );
    const code = fs.readFileSync(viewPath, 'utf-8');

    expect(code).not.toContain('1ª Opção: 3 Porquês');
    expect(code).not.toContain('Padrão Intermediário');
    expect(code).not.toContain('2 opções disponíveis');
    expect(code).not.toContain('setProfundidadePorques(3)');
    expect(code).toContain('Metodologia: 5 Porquês');
    expect(code).toContain('Padrão Oficial');
  });

  it('2. Preserva leitura/identificação de NCs históricas já gravadas com 3 Porquês e exibe 5 Porquês normalmente', () => {
    const historica3 = obterIdentificacaoAnalisePorques({
      p1: 'Por que 1?',
      r1: 'Motivo 1',
      p2: 'Por que 2?',
      r2: 'Motivo 2',
      p3: 'Por que 3?',
      r3: 'Motivo 3',
      p4: '',
      r4: '',
      p5: '',
      r5: '',
      causaRaizFinal: 'Causa raiz histórica',
      metodoEscolhido: 3
    });
    expect(historica3).toBe('Análise dos 3 Porquês');

    const padrao5 = obterIdentificacaoAnalisePorques({
      p1: 'Por que 1?',
      r1: 'Motivo 1',
      p2: 'Por que 2?',
      r2: 'Motivo 2',
      p3: 'Por que 3?',
      r3: 'Motivo 3',
      p4: 'Por que 4?',
      r4: 'Motivo 4',
      p5: 'Por que 5?',
      r5: 'Motivo 5',
      causaRaizFinal: 'Causa raiz sistêmica',
      metodoEscolhido: 5
    });
    expect(padrao5).toBe('Análise dos 5 Porquês');
  });
});
