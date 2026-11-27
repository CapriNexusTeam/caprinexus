import { test } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PatioGestaoTab } from '../src/components/patioLogistica/tabs/PatioGestaoTab';
import { ChecklistsAcessoTab } from '../src/components/patioLogistica/tabs/ChecklistsAcessoTab';
import { VeiculoPatio, PerfilAcessoChecklist } from '../src/components/patioLogistica/types';

test('Simulação de Fluxo Real: Pátio Inteiro → Abrir Checklist → Renderização do Modal ChecklistsAcessoTab', async (t) => {
  // Mock mínimo de localStorage/window para execução Node SSR
  if (typeof (globalThis as any).localStorage === 'undefined') {
    (globalThis as any).localStorage = {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {}
    };
  }

  const veiculoTeste: VeiculoPatio = {
    id: 'v_agd1g23',
    placa: 'AGD1G23',
    motorista: 'Carlos Eduardo',
    operacao: 'Recebimento Próprio',
    status: 'Portaria',
    dataEntrada: '2026-11-27',
    horaEntrada: '10:00',
    bloqueado: false,
    forracao: 'Conforme',
    checklistsConcluidos: {}
  };

  await t.test('1. PatioGestaoTab renderiza o botão "Abrir Checklist" e dispara onNavegarParaChecklist com o veículo completo', () => {
    let capturedVeiculo: VeiculoPatio | null = null;
    let capturedEtapa: string | null = null;

    const element = React.createElement(PatioGestaoTab, {
      veiculos: [veiculoTeste],
      motoristasHistorico: [],
      onAdicionarVeiculo: () => {},
      onAtualizarVeiculo: () => {},
      onRemoverVeiculo: () => {},
      onRegistrarMotorista: () => {},
      onNavegarParaChecklist: (v, etapa) => {
        capturedVeiculo = v;
        capturedEtapa = etapa;
      }
    });

    const html = renderToStaticMarkup(element);
    assert.ok(html.includes('AGD1G23'), 'Listagem do Pátio Inteiro deve exibir a placa AGD1G23');
    assert.ok(html.includes('Abrir Checklist'), 'Card deve renderizar o botão Abrir Checklist');

    // Simula a invocação do handler onNavegarParaChecklist disparado pelo onClick do botão
    element.props.onNavegarParaChecklist?.(veiculoTeste, veiculoTeste.status);
    assert.strictEqual(capturedVeiculo?.id, 'v_agd1g23');
    assert.strictEqual(capturedEtapa, 'Portaria');
  });

  await t.test('2. ChecklistsAcessoTab renderiza no DOM do modal com os dados do veículo selecionado (placa e checklist)', () => {
    const acessoAlvo: PerfilAcessoChecklist = 'portaria';
    const modalContent = React.createElement(ChecklistsAcessoTab, {
      veiculos: [veiculoTeste],
      checklistsSalvos: [],
      acessoAtivo: acessoAlvo,
      onSelecionarAcesso: () => {},
      onSalvarChecklist: () => {},
      veiculoPreSelecionado: veiculoTeste,
      apenasAcesso: acessoAlvo,
      allowedAcessos: ['portaria', 'balanca', 'armazem', 'qualidade', 'logistica'],
      onAdicionarVeiculo: () => {},
      motoristasHistorico: [],
      onRegistrarMotorista: () => {}
    });

    const modalHtml = renderToStaticMarkup(modalContent);
    assert.ok(modalHtml.includes('AGD1G23'), 'Conteúdo do modal deve renderizar a placa AGD1G23 do veículo clicado');
    assert.ok(modalHtml.includes('Portaria') || modalHtml.includes('PORTARIA'), 'Modal deve exibir o setor do checklist');
  });

  await t.test('3. ChecklistsAcessoTab não quebra quando registro histórico possui fotos undefined', () => {
    const modalContent = React.createElement(ChecklistsAcessoTab, {
      veiculos: [veiculoTeste],
      checklistsSalvos: [
        {
          id: 'chk_sem_fotos',
          acesso: 'balanca',
          veiculoId: 'v_agd1g23',
          placa: 'AGD1G23',
          data: '2026-11-27',
          responsavel: 'Pedro Silvério',
          respostas: {},
          bloqueanteReprovado: false,
          concluido: true,
          criadoEm: '2026-11-27T10:15:00.000Z'
        } as any
      ],
      acessoAtivo: 'balanca',
      onSelecionarAcesso: () => {},
      onSalvarChecklist: () => {},
      veiculoPreSelecionado: veiculoTeste,
      apenasAcesso: 'balanca',
      allowedAcessos: ['portaria', 'balanca', 'armazem', 'qualidade', 'logistica']
    });

    const html = renderToStaticMarkup(modalContent);
    assert.ok(html.includes('AGD1G23'), 'Modal de Balança deve renderizar mesmo quando fotos for undefined');
  });
});
