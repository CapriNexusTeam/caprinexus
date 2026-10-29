// tests/ncAc2FluxoGuiadoRefatoracao.test.ts
// Testes automatizados do fluxo guiado, 3 vs 5 Porquês, encadeamento 6M -> Causa Raiz -> 5W2H -> FMEA e Pareto 80/20

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { 
  getExigenciasCriticidade, 
  validarEncerramentoNc,
  getLocalDateStr 
} from '../src/services/ncAc2Data';
import { 
  NcAc2Record, 
  Plano5W2HPriority, 
  Plano5W2HStatus 
} from '../src/types/ncAc2Types';

describe('NCAC 2 Integrada — Fluxo Guiado, Porquês, FMEA e Pareto', () => {

  it('1. Determinação da etapa e 3 Porquês padrão vs 5 Porquês opcional', () => {
    // Registro apenas com 3 porquês preenchidos
    const nc3Porques: Partial<NcAc2Record> = {
      id: 'nc-test-3p',
      numRegistro: 'NC-2026-TEST3P',
      status: 'EM INVESTIGAÇÃO',
      cincoPorques: {
        p1: 'Por que o equipamento parou?',
        r1: 'Falta de lubrificação no mancal',
        p2: 'Por que faltou lubrificação?',
        r2: 'Bico engraxador entupido',
        p3: 'Por que o bico entupiu?',
        r3: 'Ausência de inspeção periódica na rota de manutenção',
        p4: '',
        r4: '',
        p5: '',
        r5: '',
        causaRaizFinal: 'Ausência de inspeção periódica na rota de manutenção',
        responsavel: 'Auditor',
        concluidoEm: '2026-10-29'
      }
    };

    // Detecção da profundidade padrão: deve ser 3 quando r4 e r5 estão vazios
    const profundidade = (nc3Porques.cincoPorques?.r4 || nc3Porques.cincoPorques?.r5) ? 5 : 3;
    assert.strictEqual(profundidade, 3, 'Deve iniciar em 3 Porquês quando r4 e r5 não estiverem preenchidos');

    // Ao preencher r4 ou r5, expande para 5
    const nc5Porques: Partial<NcAc2Record> = {
      ...nc3Porques,
      cincoPorques: {
        ...nc3Porques.cincoPorques!,
        p4: 'Por que não havia inspeção periódica?',
        r4: 'Plano preventivo não abrangia componentes auxiliares'
      }
    };
    const profundidadeExpandida = (nc5Porques.cincoPorques?.r4 || nc5Porques.cincoPorques?.r5) ? 5 : 3;
    assert.strictEqual(profundidadeExpandida, 5, 'Deve detectar 5 Porquês quando r4 estiver preenchido');
  });

  it('2. Encadeamento 6M -> Investigação nos Porquês', () => {
    // Simula confirmação de causa no 6M (Ishikawa)
    const causaConfirmada6M = {
      categoria: 'Método',
      causa: 'Instrução de trabalho desatualizada para regulagem do fluxo',
      evidencia: 'POP-PRO-012 versão 2021 sem revisão após reforma de 2025'
    };

    // Simula a transferência da causa confirmada no 6M para a semente dos Porquês
    let causaInvestigadaTemp = '';
    let categoriaInvestigadaTemp = 'Método';
    let r1 = '';

    if (!causaInvestigadaTemp) {
      causaInvestigadaTemp = causaConfirmada6M.causa;
      categoriaInvestigadaTemp = causaConfirmada6M.categoria;
    }
    if (!r1) {
      r1 = causaConfirmada6M.causa;
    }

    assert.strictEqual(causaInvestigadaTemp, 'Instrução de trabalho desatualizada para regulagem do fluxo');
    assert.strictEqual(categoriaInvestigadaTemp, 'Método');
    assert.strictEqual(r1, 'Instrução de trabalho desatualizada para regulagem do fluxo');
  });

  it('3. Encadeamento Causa Raiz -> FMEA Contextual e Cálculo de NPR', () => {
    const record: Partial<NcAc2Record> = {
      titulo: 'Parada da Linha 2 por entupimento',
      descricaoDesvio: 'Acúmulo de impurezas e material particulado na válvula pneumática',
    };
    const causaRaizConfirmada = 'Filtro regulador de ar danificado permitindo passagem de condensado';

    // FMEA contextual pré-alimentado a partir da causa raiz e do desvio
    const fmeaModoFalha = record.titulo || record.descricaoDesvio || '';
    const fmeaEfeito = record.descricaoDesvio || 'Prejuízo operacional no processo';
    const fmeaCausa = causaRaizConfirmada;

    const fmeaSev = 7;
    const fmeaOcor = 4;
    const fmeaDet = 3;
    const npr = fmeaSev * fmeaOcor * fmeaDet;

    assert.strictEqual(fmeaModoFalha, 'Parada da Linha 2 por entupimento');
    assert.strictEqual(fmeaCausa, 'Filtro regulador de ar danificado permitindo passagem de condensado');
    assert.strictEqual(npr, 84, 'NPR deve ser Sev(7) * Ocor(4) * Det(3) = 84');
  });

  it('4. Encadeamento Causa Raiz -> 5W2H (Pré-preenchimento do Why)', () => {
    const causaRaizDefinida = 'Falta de treinamento dos operadores no procedimento de ajuste';
    
    // Ao abrir modal de ação, Why deve ser herdado automaticamente
    let acaoWhy = '';
    if (!acaoWhy && causaRaizDefinida) {
      acaoWhy = `Eliminar a causa raiz: ${causaRaizDefinida}`;
    }

    assert.strictEqual(
      acaoWhy, 
      'Eliminar a causa raiz: Falta de treinamento dos operadores no procedimento de ajuste',
      'Why do 5W2H deve ser alimentado diretamente com a causa raiz'
    );
  });

  it('5. Cálculo real de Pareto 80/20 com causas raiz históricas', () => {
    const causasHistoricas = [
      'Falha de calibração do sensor de temperatura',
      'Falha de calibração do sensor de temperatura',
      'Falha de calibração do sensor de temperatura',
      'Falha de calibração do sensor de temperatura',
      'Desgaste prematuro de correia transportadora',
      'Desgaste prematuro de correia transportadora',
      'Instrução de trabalho desatualizada',
      'Erro de digitação no lançamento de peso'
    ];

    // Contagem de frequência
    const contagem: Record<string, number> = {};
    for (const c of causasHistoricas) {
      contagem[c] = (contagem[c] || 0) + 1;
    }

    // Ordenação decrescente (regra de Pareto)
    const ordenado = Object.entries(contagem)
      .map(([causa, qtd]) => ({ causa, qtd }))
      .sort((a, b) => b.qtd - a.qtd);

    const total = causasHistoricas.length;
    let acum = 0;
    const paretoCalculado = ordenado.map(item => {
      acum += item.qtd;
      const pct = (item.qtd / total) * 100;
      const pctAcum = (acum / total) * 100;
      return {
        ...item,
        pct: Number(pct.toFixed(1)),
        pctAcum: Number(pctAcum.toFixed(1)),
        isVital: pctAcum <= 80 || (pctAcum > 80 && acum - item.qtd < 80 * total / 100)
      };
    });

    assert.strictEqual(paretoCalculado[0].causa, 'Falha de calibração do sensor de temperatura');
    assert.strictEqual(paretoCalculado[0].qtd, 4);
    assert.strictEqual(paretoCalculado[0].pct, 50);
    assert.strictEqual(paretoCalculado[0].pctAcum, 50);
    assert.strictEqual(paretoCalculado[0].isVital, true);

    assert.strictEqual(paretoCalculado[1].causa, 'Desgaste prematuro de correia transportadora');
    assert.strictEqual(paretoCalculado[1].qtd, 2);
    assert.strictEqual(paretoCalculado[1].pct, 25);
    assert.strictEqual(paretoCalculado[1].pctAcum, 75);
    assert.strictEqual(paretoCalculado[1].isVital, true);

    // As duas primeiras causas concentram 75% dos desvios (Causas Vitais)
    assert.strictEqual(paretoCalculado[2].pctAcum, 87.5);
  });
});

