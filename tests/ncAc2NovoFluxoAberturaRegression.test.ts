import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

test('Novo Fluxo de Abertura de NC e Oportunidade de Melhoria — Regras e Sequência Homologada', async (t) => {
  const moduleViewPath = path.resolve('src/components/nc_ac2/NcAc2ModuleView.tsx');
  const modalPath = path.resolve('src/components/nc_ac2/components/NcAc2NovaOcorrenciaModal.tsx');
  const typesPath = path.resolve('src/types/ncAc2Types.ts');

  const moduleViewContent = fs.readFileSync(moduleViewPath, 'utf-8');
  const modalContent = fs.readFileSync(modalPath, 'utf-8');
  const typesContent = fs.readFileSync(typesPath, 'utf-8');

  await t.test('1. Botão "+" não deve conter a palavra "Abrir" nos itens de menu', () => {
    assert.strictEqual(
      moduleViewContent.includes('Abrir Não Conformidade'),
      false,
      'Não deve conter "Abrir Não Conformidade"'
    );
    assert.strictEqual(
      moduleViewContent.includes('Abrir Oportunidade de Melhoria'),
      false,
      'Não deve conter "Abrir Oportunidade de Melhoria"'
    );
    assert.ok(
      moduleViewContent.includes('Não Conformidade'),
      'Deve conter "Não Conformidade"'
    );
    assert.ok(
      moduleViewContent.includes('Oportunidade de Melhoria'),
      'Deve conter "Oportunidade de Melhoria"'
    );
  });

  await t.test('2. SearchableSelectBox não deve exibir "Opções cadastradas (Ordem alfabética) X de Y"', () => {
    assert.strictEqual(
      modalContent.includes('Opções cadastradas (Ordem alfabética)'),
      false,
      'Texto de contagem e cabeçalho do dropdown deve ter sido removido'
    );
  });

  await t.test('3. Origem do Desvio deve iniciar vazia e sem caixa de texto de contexto interno', () => {
    // Estado inicial de origem deve ser vazio
    assert.ok(
      modalContent.includes("useState<NcAc2Origin>('' as any)"),
      'Origem deve ser inicializada como vazia'
    );
    // Em resetFormState deve resetar para vazio
    assert.ok(
      modalContent.includes("setOrigem('' as any)"),
      'Reset do formulário deve manter origem vazia'
    );
    // Caixa de "Contexto da Origem Interna" deve ter sido removida
    assert.strictEqual(
      modalContent.includes('Contexto da Origem Interna'),
      false,
      'Caixa de contexto estático da origem interna deve ter sido removida'
    );
  });

  await t.test('4. Ordem sequencial estrita dos 6 blocos no formulário', () => {
    const idxBloco1 = modalContent.indexOf('1. Contexto do Ocorrido');
    const idxBloco2 = modalContent.indexOf('2. {isOM ? \'Identificação da Melhoria\' : \'Identificação da Ocorrência\'}');
    const idxBloco3 = modalContent.indexOf('3. {isOM ? \'Impacto e Abrangência\' : \'Impacto e Rastreabilidade\'}');
    const idxBloco4 = modalContent.indexOf('4. {isOM ? \'Direcionamento e Prazos\' : \'Disposição, Destino e Prazos\'}');
    const idxBloco5 = modalContent.indexOf('5. Evidências');
    const idxBloco6 = modalContent.indexOf('6. Máquina / Equipamento');

    assert.ok(idxBloco1 !== -1, 'Bloco 1 deve existir');
    assert.ok(idxBloco2 !== -1, 'Bloco 2 deve existir');
    assert.ok(idxBloco3 !== -1, 'Bloco 3 deve existir');
    assert.ok(idxBloco4 !== -1, 'Bloco 4 deve existir');
    assert.ok(idxBloco5 !== -1, 'Bloco 5 deve existir');
    assert.ok(idxBloco6 !== -1, 'Bloco 6 deve existir');

    assert.ok(idxBloco1 < idxBloco2, 'Bloco 1 (Contexto) deve vir antes do Bloco 2 (Identificação)');
    assert.ok(idxBloco2 < idxBloco3, 'Bloco 2 (Identificação) deve vir antes do Bloco 3 (Impacto)');
    assert.ok(idxBloco3 < idxBloco4, 'Bloco 3 (Impacto) deve vir antes do Bloco 4 (Disposição e Destino)');
    assert.ok(idxBloco4 < idxBloco5, 'Bloco 4 (Disposição/Destino) deve vir antes do Bloco 5 (Evidências)');
    assert.ok(idxBloco5 < idxBloco6, 'Bloco 5 (Evidências) deve vir antes do Bloco 6 (Máquina/Equipamento)');
  });

  await t.test('5. Bloco 1 Contexto contém Data, Setor Emitente, Local, Atividade e Origem', () => {
    const idxBloco1 = modalContent.indexOf('1. Contexto do Ocorrido');
    const idxBloco2 = modalContent.indexOf('2. {isOM ? \'Identificação da Melhoria\' : \'Identificação da Ocorrência\'}');
    const bloco1Text = modalContent.substring(idxBloco1, idxBloco2);

    assert.ok(bloco1Text.includes('Data do Ocorrido *'), 'Data do Ocorrido deve estar no Bloco 1');
    assert.ok(bloco1Text.includes('label="Setor Emitente"'), 'Setor Emitente deve estar no Bloco 1');
    assert.ok(bloco1Text.includes('label="Local do Ocorrido"'), 'Local do Ocorrido deve estar no Bloco 1');
    assert.ok(bloco1Text.includes('Atividade / Operação'), 'Atividade / Operação deve estar no Bloco 1');
    assert.ok(bloco1Text.includes('label="Origem do Desvio"'), 'Origem do Desvio deve estar no Bloco 1');
  });

  await t.test('6. Bloco 2 Identificação contém Título, Descrição e Ação Imediata', () => {
    const idxBloco2 = modalContent.indexOf('2. {isOM ? \'Identificação da Melhoria\' : \'Identificação da Ocorrência\'}');
    const idxBloco3 = modalContent.indexOf('3. {isOM ? \'Impacto e Abrangência\' : \'Impacto e Rastreabilidade\'}');
    const bloco2Text = modalContent.substring(idxBloco2, idxBloco3);

    assert.ok(bloco2Text.includes('Título da Ocorrência *') || bloco2Text.includes('Título da Oportunidade de Melhoria *'), 'Título deve estar no Bloco 2');
    assert.ok(bloco2Text.includes('O que você encontrou de errado? *'), 'Pergunta de desvio NC deve estar no Bloco 2');
    assert.ok(bloco2Text.includes('O que você identificou que pode ser melhorado? *'), 'Pergunta de melhoria OM deve estar no Bloco 2');
    assert.ok(bloco2Text.includes('O que você fez imediatamente? (Ação imediata de contenção)'), 'Ação Imediata NC deve estar no Bloco 2');
    assert.ok(bloco2Text.includes('O que foi feito inicialmente? (quando aplicável)'), 'Ação Inicial OM deve estar no Bloco 2');
  });

  await t.test('7. Bloco 3 Impacto contém Lote, Quantidade, Gravidade e Tipo de Falha', () => {
    const idxBloco3 = modalContent.indexOf('3. {isOM ? \'Impacto e Abrangência\' : \'Impacto e Rastreabilidade\'}');
    const idxBloco4 = modalContent.indexOf('4. {isOM ? \'Direcionamento e Prazos\' : \'Disposição, Destino e Prazos\'}');
    const bloco3Text = modalContent.substring(idxBloco3, idxBloco4);

    assert.ok(bloco3Text.includes('Lote Afetado'), 'Lote Afetado deve estar no Bloco 3');
    assert.ok(bloco3Text.includes('Quantidade Afetada'), 'Quantidade Afetada deve estar no Bloco 3');
    assert.ok(bloco3Text.includes('Gravidade / Impacto *'), 'Gravidade deve estar no Bloco 3');
    assert.ok(bloco3Text.includes('Tipo de Falha (Opcional)'), 'Tipo de Falha deve estar no Bloco 3');
  });

  await t.test('8. Bloco 4 Disposição e Destino contém Disposição, Setor Destino e Prazos', () => {
    const idxBloco4 = modalContent.indexOf('4. {isOM ? \'Direcionamento e Prazos\' : \'Disposição, Destino e Prazos\'}');
    const idxBloco5 = modalContent.indexOf('5. Evidências');
    const bloco4Text = modalContent.substring(idxBloco4, idxBloco5);

    assert.ok(bloco4Text.includes('Disposição do Produto / Lote Afetado *'), 'Disposição deve estar no Bloco 4');
    assert.ok(bloco4Text.includes('label="Setor Destino (Tratamento)"'), 'Setor Destino deve estar no Bloco 4');
    assert.ok(bloco4Text.includes('Prazo de Início (Opcional)'), 'Prazo de Início deve estar no Bloco 4');
    assert.ok(bloco4Text.includes('Prazo de Conclusão (Opcional)'), 'Prazo de Conclusão deve estar no Bloco 4');
  });

  await t.test('9. Bloco 5 Evidências e Bloco 6 Equipamento', () => {
    const idxBloco5 = modalContent.indexOf('5. Evidências');
    const idxBloco6 = modalContent.indexOf('6. Máquina / Equipamento');
    const bloco5Text = modalContent.substring(idxBloco5, idxBloco6);
    const bloco6Text = modalContent.substring(idxBloco6);

    assert.ok(bloco5Text.includes('Selecionar Fotos'), 'Botão Selecionar Fotos deve estar no Bloco 5');
    assert.ok(bloco5Text.includes('Tirar Foto (Câmera)'), 'Botão Tirar Foto (Câmera) deve estar no Bloco 5');
    assert.ok(bloco5Text.includes('Link Complementar de Pasta / Documento (Opcional)'), 'Link complementar deve estar no Bloco 5');

    assert.ok(bloco6Text.includes('A ocorrência envolve máquina ou equipamento cadastrado?'), 'Pergunta de equipamento deve estar no Bloco 6');
    assert.ok(bloco6Text.includes('Equipamento no Registro Patrimonial *'), 'Equipamento no patrimônio deve estar no Bloco 6');
  });

  await t.test('10. Tipos suportam prazoInicio e tipoFalha preservando retrocompatibilidade', () => {
    assert.ok(typesContent.includes('prazoInicio?: string;'), 'Tipo NcAc2Record deve suportar prazoInicio');
    assert.ok(typesContent.includes('tipoFalha?: string;'), 'Tipo NcAc2Record deve suportar tipoFalha');
  });

  await t.test('11. Header de Tratamento: título com ênfase laranja/verde, cards menores ao meio e botões compactos', () => {
    const tratamentoViewPath = path.resolve('src/components/nc_ac2/tabs/NcAc2TratamentoView.tsx');
    const tratamentoContent = fs.readFileSync(tratamentoViewPath, 'utf-8');

    // Título com ênfase laranja para NC e verde para OM
    assert.ok(
      tratamentoContent.includes("isOM") &&
      tratamentoContent.includes("text-amber-500") &&
      tratamentoContent.includes("text-emerald-600"),
      'Título deve ter cor laranja para NC e verde para OM'
    );

    // Cards / Badges menores com text-[10px]
    assert.ok(
      tratamentoContent.includes("text-[10px] font-mono font-bold px-2 py-0.5 rounded"),
      'Badges devem ser compactos e menores com text-[10px]'
    );

    // Botões compactos (px-2.5 py-1.5 rounded-lg text-xs)
    assert.ok(
      tratamentoContent.includes("px-2.5 py-1.5 rounded-lg text-xs font-semibold"),
      'Botão de Compartilhar Link deve ser mais compacto'
    );
    assert.ok(
      tratamentoContent.includes("px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600"),
      'Botão CONTINUAR TRATAMENTO deve ser compacto'
    );
  });
});
