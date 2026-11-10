import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  ChecklistLimpezaService
} from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaService';
import {
  LINHAS_ARMAZEM_PRESET,
  ETAPAS_LIMPEZA_CONFIG,
  FotoAnexo
} from '../src/components/logisticaArmazem/checklistLimpeza/types';
import { notificationEngine } from '../src/services/notificationEngine';

// Mock de notificação
(notificationEngine as any).emitEvent = async () => 'notif-mock-ok';

describe('Checklist Limpeza da Linha — Refinamento Mobile e Integridade Funcional', () => {
  const mockStorage: Record<string, string> = {};

  beforeEach(() => {
    Object.keys(mockStorage).forEach(k => delete mockStorage[k]);
    (globalThis as any).localStorage = {
      getItem: (key: string) => mockStorage[key] || null,
      setItem: (key: string, val: string) => { mockStorage[key] = val; },
      removeItem: (key: string) => { delete mockStorage[key]; }
    };
    delete (globalThis as any).window;
    ChecklistLimpezaService.salvarChecklists([]);
  });

  it('1. Validação estática de responsividade mobile no componente ChecklistLimpezaLinhaTab', () => {
    const filePath = path.resolve('src/components/logisticaArmazem/checklistLimpeza/ChecklistLimpezaLinhaTab.tsx');
    const content = fs.readFileSync(filePath, 'utf-8');

    // Verifica botões de ação do topo em grid de 2 colunas no mobile
    assert.match(content, /grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2/, 'Ações do topo devem usar grid de 2 colunas no mobile');

    // Verifica sub-abas com suporte a layout 50%/50% no mobile
    assert.match(content, /grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 border-b/, 'Sub-abas devem se ajustar perfeitamente no mobile');
    assert.match(content, /<span className="hidden sm:inline">Linhas e <\/span>Em Andamento/, 'Sub-aba Em Andamento deve ter texto responsivo curto no mobile');

    // Verifica botão exclusivo de Câmera no mobile e remoção de Anexar Arquivo
    assert.match(content, /Tirar Foto/, 'Botão exclusivo de câmera deve estar visível');
    assert.strictEqual(content.includes('Anexar Arquivo'), false, 'Opção Anexar Arquivo deve estar completamente removida');

    // Verifica modais com contenção de altura para telas compactas
    assert.match(content, /max-h-\[92vh\] overflow-y-auto/, 'Modais devem possuir contenção max-h para telas compactas');

    // Verifica stepper tátil com navegação por clique
    assert.match(content, /scrollIntoView\(\{ behavior: 'smooth', block: 'start' \}\)/, 'Stepper deve permitir scroll suave ao tocar na etapa');

    // Verifica card de checklists em andamento reestruturado (não-espremido)
    assert.match(content, /Progresso das Etapas:/, 'Card de checklists em andamento deve ter indicador claro de progresso');

    // Polimento completo mobile: prevenção de overflow horizontal e contenção de botões/inputs
    assert.match(content, /overflow-x-hidden/, 'Container raiz deve prevenir rolagem horizontal indesejada');
    assert.match(content, /id="select-etapa-reprovar"[\s\S]{0,260}w-full max-w-full min-w-0 sm:max-w-xs/, 'Select da Etapa 8 deve respeitar largura do container mobile');
    assert.match(content, /grid-cols-1 sm:grid-cols-2 gap-3/, 'Campos de data e horário devem empilhar em celulares menores');
    assert.match(content, /flex-col-reverse sm:flex-row sm:items-center gap-2 w-full sm:w-auto/, 'Botões de Reabrir e Próxima Etapa devem evitar aperto em telas estreitas');
    assert.match(content, /flex flex-col sm:flex-row sm:flex-nowrap[\s\S]{0,1200}Visualizar Detalhes/, 'Botões da lista de finalizados devem empilhar com largura total no mobile');
  });

  it('2. Fluxo operacional completo nas 3 linhas homologadas (Recebimento, Rebenefício e Expedição)', () => {
    for (const linha of LINHAS_ARMAZEM_PRESET) {
      // 1. Iniciar checklist
      const chk = ChecklistLimpezaService.criarNovoChecklist({
        linha,
        lote: `LOTE-MOB-${linha.toUpperCase()}-01`,
        responsavel: 'Operador Mobile',
        responsavelId: 'usr-mob-01',
        dataExecucao: '2026-11-09',
        horarioInicio: '08:30'
      });

      assert.ok(chk.id, 'Checklist deve ser criado com ID');
      assert.strictEqual(chk.status, 'EM_ANDAMENTO');

      // 2. Concluir etapas 1 a 6 (etapas 2 a 6 exigem foto)
      const res1 = ChecklistLimpezaService.atualizarEtapa(chk.id, 1, {
        concluida: true,
        responsavel: 'Operador Mobile'
      });
      assert.strictEqual(res1.success, true);

      const mockFoto: FotoAnexo = {
        id: 'FOTO-MOB-1',
        url: 'data:image/jpeg;base64,mockfoto',
        nomeArquivo: 'foto_mobile.jpg',
        enviadoEm: new Date().toISOString()
      };

      for (let e = 2; e <= 6; e++) {
        const res = ChecklistLimpezaService.atualizarEtapa(chk.id, e, {
          concluida: true,
          foto: { ...mockFoto, id: `FOTO-MOB-${e}` },
          responsavel: 'Operador Mobile'
        });
        assert.strictEqual(res.success, true);
      }

      // 3. Concluir Etapa 7 com foto
      const res7 = ChecklistLimpezaService.atualizarEtapa(chk.id, 7, {
        concluida: true,
        foto: mockFoto,
        responsavel: 'Operador Mobile'
      });
      assert.strictEqual(res7.success, true);

      // 4. Aprovação e Liberação da Linha na Etapa 7
      const resAprov = ChecklistLimpezaService.aprovarLiberacaoLinhaEtapa7(chk.id, {
        nomeAprovador: 'Filipe Aprovador',
        aprovadorId: 'usr-filipe',
        cargoAprovador: 'Encarregado de Armazém',
        parecer: 'Linha aprovada para recebimento na versão mobile.'
      });
      assert.strictEqual(resAprov.success, true);
      assert.strictEqual(resAprov.checklist?.linhaAptaParaRecebimento, true);

      // 5. Finalizar checklist na Etapa 8 (Limpeza Superficial)
      const res8 = ChecklistLimpezaService.finalizarChecklistEtapa8(chk.id, {
        tipoLimpeza: 'SUPERFICIAL',
        responsavel: 'Operador Mobile'
      });
      assert.strictEqual(res8.success, true);
      assert.strictEqual(res8.checklist?.status, 'APROVADO');

      // 6. Consultar nos finalizados
      const todos = ChecklistLimpezaService.getChecklists();
      const finalizado = todos.find(c => c.id === chk.id);
      assert.ok(finalizado, 'Checklist deve constar no storage');
      assert.strictEqual(finalizado?.status, 'APROVADO');
      assert.strictEqual(finalizado?.linhaAptaParaRecebimento, true);
    }
  });

  it('3. Preservação estrita das regras de negócio e independência das etapas 7 e 8', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-IND-01',
      responsavel: 'Operador Teste',
      dataExecucao: '2026-11-09',
      horarioInicio: '09:00'
    });

    // Conclui de 1 a 6
    for (let i = 1; i <= 6; i++) {
      ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        responsavel: 'Operador Teste'
      });
    }

    // Aprova Etapa 7 (com ignorarPendencias para fluxo ágil de teste)
    ChecklistLimpezaService.aprovarLiberacaoLinhaEtapa7(chk.id, {
      usuario: { id: 'usr-filipe', username: 'filipe', name: 'Filipe' },
      nomeAprovador: 'Filipe',
      aprovadorId: 'usr-filipe',
      cargoAprovador: 'Líder',
      parecer: 'Ok',
      ignorarPendencias: true
    });

    const atual = ChecklistLimpezaService.getChecklists().find(c => c.id === chk.id)!;
    assert.strictEqual(atual.linhaAptaParaRecebimento, true, 'Linha deve estar apta antes da etapa 8');
    assert.strictEqual(atual.etapas[8].concluida, false, 'Etapa 8 não deve ser concluída antecipadamente');
  });
});
