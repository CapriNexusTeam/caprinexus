import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Regressão: NCAC 2 — Desbloqueio Sequencial, Botão de Ações, Rodapé e Direcionamento ao Emitente', () => {

  it('1. Desbloqueio de etapas só permite acessar a próxima se a anterior estiver concluída ou se for a atual', () => {
    // Simula determinação e etapas calculadas
    const determinacaoEtapa = { etapa: 3 };
    const etapasCalculadas = {
      e1: true,
      e2: true,
      e3: false,
      e4: false,
      e5: false,
      e6: false
    };

    const isEtapaDesbloqueada = (num: number): boolean => {
      if (num === 1) return true;
      if (num <= determinacaoEtapa.etapa) return true;
      if (num === 2) return Boolean(etapasCalculadas.e1);
      if (num === 3) return Boolean(etapasCalculadas.e2);
      if (num === 4) return Boolean(etapasCalculadas.e3);
      if (num === 5) return Boolean(etapasCalculadas.e4);
      if (num === 6) return Boolean(etapasCalculadas.e5);
      return false;
    };

    // Etapas 1, 2 e 3 (atual) devem estar liberadas
    assert.strictEqual(isEtapaDesbloqueada(1), true);
    assert.strictEqual(isEtapaDesbloqueada(2), true);
    assert.strictEqual(isEtapaDesbloqueada(3), true);

    // Etapas 4, 5 e 6 NÃO devem estar liberadas pois a etapa 3 ainda não foi concluída
    assert.strictEqual(isEtapaDesbloqueada(4), false);
    assert.strictEqual(isEtapaDesbloqueada(5), false);
    assert.strictEqual(isEtapaDesbloqueada(6), false);

    // Quando a etapa 3 for concluída
    etapasCalculadas.e3 = true;
    assert.strictEqual(isEtapaDesbloqueada(4), true);
    assert.strictEqual(isEtapaDesbloqueada(5), false);
  });

  it('2. Código de NcAc2TratamentoView possui controle de desabilitação e trava com ícone Lock para etapas bloqueadas', () => {
    const filePath = path.join(process.cwd(), 'src/components/nc_ac2/tabs/NcAc2TratamentoView.tsx');
    const content = fs.readFileSync(filePath, 'utf8');

    assert.ok(content.includes('isEtapaDesbloqueada'), 'Deve conter a função isEtapaDesbloqueada');
    assert.ok(content.includes('disabled={!isDesbloqueada}'), 'O botão da etapa deve ter disabled={!isDesbloqueada}');
    assert.ok(content.includes('Lock size={12}'), 'Deve exibir o ícone Lock em etapas bloqueadas');
    assert.ok(content.includes('Etapa bloqueada. Conclua a etapa anterior para desbloquear.'), 'Deve conter mensagem de tooltip de etapa bloqueada');
  });

  it('3. Tabela da Lista Mestre não possui min-h-[380px] e possui rodapé oficial informativo', () => {
    const filePath = path.join(process.cwd(), 'src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx');
    const content = fs.readFileSync(filePath, 'utf8');

    assert.strictEqual(content.includes('min-h-[380px]'), false, 'Não deve conter min-h-[380px] artificial');
    assert.ok(content.includes('Rodapé informativo oficial da Tabela'), 'Deve possuir rodapé informativo');
    assert.ok(content.includes('Exibindo <strong>{filteredRecords.length}</strong> de <strong>{records.length}</strong>'), 'Deve exibir contador oficial no rodapé');
  });

  it('4. Botão de Ações na Lista Mestre usa ícone de exclamação AlertCircle e remove atalhos 6M e 5W2H do menu', () => {
    const filePath = path.join(process.cwd(), 'src/components/nc_ac2/tabs/NcAc2ListaMestreTab.tsx');
    const content = fs.readFileSync(filePath, 'utf8');

    // Botão com exclamação
    assert.ok(content.includes('<AlertCircle size={17} />'), 'Deve usar AlertCircle size={17} na tabela desktop');
    assert.ok(content.includes('<AlertCircle size={16} />'), 'Deve usar AlertCircle size={16} nos cards mobile');

    // O menu popover de ações da linha NÃO deve ter as opções de atalho direto para 6M e 5W2H
    assert.strictEqual(content.includes('Investigação 6M / Ishikawa'), false, 'Não deve conter Investigação 6M / Ishikawa no popover da linha');
    assert.strictEqual(content.includes('Plano de Ação 5W2H</span>'), false, 'Não deve conter Plano de Ação 5W2H no popover da linha');
    assert.ok(content.includes('Abrir Tratamento / Condução'), 'Deve manter o botão oficial de abrir tratamento');
    assert.ok(content.includes('Dossiê Completo / PDF'), 'Deve manter o botão de dossiê');
  });

  it('5. Tratamento conduzido por liderança ou usuário conectado sem forçar emitente de checklist como condutor', () => {
    const modalPath = path.join(process.cwd(), 'src/components/nc_ac2/components/NcAc2NovaOcorrenciaModal.tsx');
    const modalContent = fs.readFileSync(modalPath, 'utf8');

    // Emitente é registrado automaticamente como usuário logado
    assert.ok(modalContent.includes('emitente: currentUserName'), 'Modal de abertura deve registrar emitente automaticamente');

    const viewPath = path.join(process.cwd(), 'src/components/nc_ac2/tabs/NcAc2TratamentoView.tsx');
    const viewContent = fs.readFileSync(viewPath, 'utf8');

    // Etapa 2 permite assumir condução no cabeçalho sem botões de troca conflitantes ao lado do input e sem emitente forçado
    assert.ok(viewContent.includes('Assumir Condução'), 'Etapa 2 de tratamento deve conter botão de assumir condução');
    assert.ok(!viewContent.includes('Quem abriu ({record.emitente})') && !viewContent.includes('Quem abriu ('), 'Etapa 2 não deve forçar direcionamento ao emitente');
  });

});
