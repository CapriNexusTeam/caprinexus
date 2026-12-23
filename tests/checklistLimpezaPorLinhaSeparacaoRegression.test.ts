import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  ChecklistLimpezaService
} from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaService';
import {
  getEtapasLimpezaConfigPorLinha,
  ETAPAS_RECEBIMENTO_CONFIG,
  ETAPAS_REBENEFICIO_CONFIG,
  ETAPAS_EXPEDICAO_CONFIG,
  ETAPAS_LIMPEZA_CONFIG,
  FotoAnexo
} from '../src/components/logisticaArmazem/checklistLimpeza/types';
import { notificationEngine } from '../src/services/notificationEngine';

(notificationEngine as any).emitEvent = async () => 'notif-mock-ok';

const mockStorage: Record<string, string> = {};

const makeFoto = (tag: string): FotoAnexo => ({
  id: `FOTO-${tag}-${Math.random().toString(36).slice(2, 7)}`,
  url: 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  nomeArquivo: `foto_${tag}.jpg`,
  enviadoEm: new Date().toISOString()
});

describe('Checklist Limpeza da Linha — Separação e Isolamento por Linha Selecionada', () => {
  beforeEach(() => {
    Object.keys(mockStorage).forEach(k => delete mockStorage[k]);
    (globalThis as any).localStorage = {
      getItem: (key: string) => mockStorage[key] || null,
      setItem: (key: string, val: string) => {
        mockStorage[key] = val;
      },
      removeItem: (key: string) => {
        delete mockStorage[key];
      }
    };
    delete (globalThis as any).window;
    (ChecklistLimpezaService as any).quotaFallbackActive = false;
  });
  it('1. Recebimento: mantém 100% intactas as 8 etapas originais com aprovação final na Etapa 8', () => {
    const etapas = getEtapasLimpezaConfigPorLinha('Recebimento');
    assert.strictEqual(etapas.length, 8);
    assert.strictEqual(etapas, ETAPAS_RECEBIMENTO_CONFIG);
    assert.strictEqual(etapas, ETAPAS_LIMPEZA_CONFIG);

    assert.strictEqual(etapas[0].numero, 1);
    assert.strictEqual(etapas[0].titulo, 'Verificação inicial da limpeza da linha');
    assert.strictEqual(etapas[0].tipo, 'check');

    assert.strictEqual(etapas[1].numero, 2);
    assert.strictEqual(etapas[1].titulo, 'Limpeza externa da moega e varrição do chão');
    assert.strictEqual(etapas[1].tipo, 'foto');
    assert.strictEqual(etapas[1].fotoObrigatoria, true);

    assert.strictEqual(etapas[2].numero, 3);
    assert.strictEqual(etapas[2].titulo, 'Limpeza interna da moega');
    assert.strictEqual(etapas[2].tipo, 'foto');

    assert.strictEqual(etapas[3].numero, 4);
    assert.strictEqual(etapas[3].titulo, 'Limpeza do pé do elevador');
    assert.strictEqual(etapas[3].tipo, 'foto');

    assert.strictEqual(etapas[4].numero, 5);
    assert.strictEqual(etapas[4].titulo, 'Limpeza da caixa com os batedores');
    assert.strictEqual(etapas[4].tipo, 'check');
    assert.strictEqual(etapas[4].fotoObrigatoria, false);

    assert.strictEqual(etapas[5].numero, 6);
    assert.strictEqual(etapas[5].titulo, 'Limpeza dos ímãs da balança e embegadeira');
    assert.strictEqual(etapas[5].tipo, 'foto');

    assert.strictEqual(etapas[6].numero, 7);
    assert.strictEqual(etapas[6].titulo, 'Organização dos materiais e utensílios');
    assert.strictEqual(etapas[6].tipo, 'check');

    assert.strictEqual(etapas[7].numero, 8);
    assert.strictEqual(etapas[7].titulo, 'Aprovação final e liberação da linha');
    assert.strictEqual(etapas[7].tipo, 'check_aprovacao');
  });

  it('2. Rebenefício: carrega exclusivamente os 12 itens especificados, com Registro Fotográfico destacado no item 12', () => {
    const etapas = getEtapasLimpezaConfigPorLinha('Rebenefício');
    assert.strictEqual(etapas.length, 12);
    assert.strictEqual(etapas, ETAPAS_REBENEFICIO_CONFIG);

    const titulosEsperados = [
      'Limpar os pés dos elevadores',
      'Limpar as moegas',
      'Limpar os peneirões (Simples)',
      'Limpar os peneirões (Completa)**',
      'Limpar o catador de pedras',
      'Limpar as tulhas e balões',
      'Limpar as mesas dessimétricas',
      'Limpar a máquina selecionadora de grãos',
      'Limpar imãs das máquinas e da balança embegadeira',
      'Teste Simples de Imã ***',
      'Verificar a limpeza do BAG de ensaque',
      'Registro fotográfico'
    ];

    titulosEsperados.forEach((titulo, idx) => {
      assert.strictEqual(etapas[idx].numero, idx + 1);
      assert.strictEqual(etapas[idx].titulo, titulo);
      if (idx === 11) {
        assert.strictEqual(etapas[idx].tipo, 'foto');
        assert.strictEqual(etapas[idx].fotoObrigatoria, true);
        assert.strictEqual(etapas[idx].destaque, true);
      } else {
        assert.strictEqual(etapas[idx].tipo, 'check');
        assert.strictEqual(etapas[idx].fotoObrigatoria, false);
      }
    });
  });

  it('3. Expedição: carrega exclusivamente os 11 itens especificados, com Registro Fotográfico destacado no item 11', () => {
    const etapas = getEtapasLimpezaConfigPorLinha('Expedição');
    assert.strictEqual(etapas.length, 11);
    assert.strictEqual(etapas, ETAPAS_EXPEDICAO_CONFIG);

    const titulosEsperados = [
      'Limpar os pés dos elevadores',
      'Limpar as moegas',
      'Limpar as tulhas e balões',
      'Limpar as tulhas e balões', // placeholder check
      '**Teste Imã',
      'Limpar o estufador (quando aplicável)',
      'Limpar a Dala transportadora (quando aplicável)',
      'Varrer o chão',
      'Organizar os utensílios, baldes, bacias, sacos de amostra, vassouras, etc.',
      'Verificar a limpeza do BAG de ensaque (se aplicável)',
      'Registro fotográfico'
    ];
    // Ajusta o índice 3 para 'Limpar imãs do maquinário e da balança embegadeira'
    titulosEsperados[3] = 'Limpar imãs do maquinário e da balança embegadeira';

    titulosEsperados.forEach((titulo, idx) => {
      assert.strictEqual(etapas[idx].numero, idx + 1);
      assert.strictEqual(etapas[idx].titulo, titulo);
      if (idx === 10) {
        assert.strictEqual(etapas[idx].tipo, 'foto');
        assert.strictEqual(etapas[idx].fotoObrigatoria, true);
        assert.strictEqual(etapas[idx].destaque, true);
      } else {
        assert.strictEqual(etapas[idx].tipo, 'check');
        assert.strictEqual(etapas[idx].fotoObrigatoria, false);
      }
    });
  });

  it('4. Criar checklist em cada linha gera exatamente as etapas correspondentes e salva no histórico', () => {
    const chkReceb = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-REC-100',
      responsavel: 'Operador Recebimento'
    });
    assert.strictEqual(Object.keys(chkReceb.etapas).length, 8);
    const progReceb = ChecklistLimpezaService.calcularProgresso(chkReceb);
    assert.strictEqual(progReceb.total, 8);
    assert.strictEqual(progReceb.concluidas, 0);

    const chkReben = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Rebenefício',
      lote: 'LOTE-REB-200',
      responsavel: 'Operador Rebenefício'
    });
    assert.strictEqual(Object.keys(chkReben.etapas).length, 12);
    const progReben = ChecklistLimpezaService.calcularProgresso(chkReben);
    assert.strictEqual(progReben.total, 12);
    assert.strictEqual(progReben.concluidas, 0);

    const chkExped = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Expedição',
      lote: 'LOTE-EXP-300',
      responsavel: 'Operador Expedição'
    });
    assert.strictEqual(Object.keys(chkExped.etapas).length, 11);
    const progExped = ChecklistLimpezaService.calcularProgresso(chkExped);
    assert.strictEqual(progExped.total, 11);
    assert.strictEqual(progExped.concluidas, 0);
  });

  it('5. Valida execução sequencial, exigência de foto no item 12 e liberação final na linha de Rebenefício', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Rebenefício',
      lote: 'LOTE-TEST-REB',
      responsavel: 'Operador Rebenefício'
    });

    // Conclui passos 1 a 11 (checks)
    for (let i = 1; i <= 11; i++) {
      const res = ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        responsavel: 'Operador Rebenefício'
      });
      assert.strictEqual(res.success, true, `Rebenefício etapa ${i} falhou: ${res.error}`);
    }

    // Tentar concluir etapa 12 (Registro fotográfico) sem foto deve falhar
    const res12SemFoto = ChecklistLimpezaService.atualizarEtapa(chk.id, 12, {
      concluida: true,
      responsavel: 'Operador Rebenefício'
    });
    assert.strictEqual(res12SemFoto.success, false);
    assert.ok(res12SemFoto.error?.includes('fotografia'));

    // Concluir etapa 12 com foto válida
    const res12ComFoto = ChecklistLimpezaService.atualizarEtapa(chk.id, 12, {
      concluida: true,
      responsavel: 'Operador Rebenefício',
      foto: makeFoto('rebeneficio-et12')
    });
    assert.strictEqual(res12ComFoto.success, true);

    // Agora o checklist deve estar aguardando aprovação
    const chkAtual = ChecklistLimpezaService.getChecklistById(chk.id)!;
    assert.strictEqual(chkAtual.status, 'AGUARDANDO_APROVACAO');
    const progFinal = ChecklistLimpezaService.calcularProgresso(chkAtual);
    assert.strictEqual(progFinal.concluidas, 12);
    assert.strictEqual(progFinal.total, 12);
    assert.strictEqual(progFinal.porcentagem, 100);

    // Aprova e libera linha
    const resAprov = ChecklistLimpezaService.finalizarChecklistEtapa8(chk.id, {
      usuario: { id: 'aprov-1', name: 'Supervisor Rebenefício', role: 'admin' },
      parecer: 'Linha de rebenefício aprovada e liberada.'
    });
    assert.strictEqual(resAprov.success, true);
    assert.strictEqual(resAprov.checklist?.status, 'APROVADO');
    assert.strictEqual(resAprov.checklist?.linhaAptaParaRecebimento, true);
  });

  it('6. Valida execução sequencial, exigência de foto no item 11 e liberação final na linha de Expedição', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Expedição',
      lote: 'LOTE-TEST-EXP',
      responsavel: 'Operador Expedição'
    });

    // Conclui passos 1 a 10 (checks)
    for (let i = 1; i <= 10; i++) {
      const res = ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        responsavel: 'Operador Expedição'
      });
      assert.strictEqual(res.success, true, `Rebenefício etapa ${i} falhou: ${res.error}`);
    }

    // Tentar concluir etapa 11 (Registro fotográfico) sem foto deve falhar
    const res11SemFoto = ChecklistLimpezaService.atualizarEtapa(chk.id, 11, {
      concluida: true,
      responsavel: 'Operador Expedição'
    });
    assert.strictEqual(res11SemFoto.success, false);
    assert.ok(res11SemFoto.error?.includes('fotografia'));

    // Concluir etapa 11 com foto válida
    const res11ComFoto = ChecklistLimpezaService.atualizarEtapa(chk.id, 11, {
      concluida: true,
      responsavel: 'Operador Expedição',
      foto: makeFoto('expedicao-et11')
    });
    assert.strictEqual(res11ComFoto.success, true);

    // Agora o checklist deve estar aguardando aprovação
    const chkAtual = ChecklistLimpezaService.getChecklistById(chk.id)!;
    assert.strictEqual(chkAtual.status, 'AGUARDANDO_APROVACAO');
    const progFinal = ChecklistLimpezaService.calcularProgresso(chkAtual);
    assert.strictEqual(progFinal.concluidas, 11);
    assert.strictEqual(progFinal.total, 11);
    assert.strictEqual(progFinal.porcentagem, 100);

    // Aprova e libera linha
    const resAprov = ChecklistLimpezaService.finalizarChecklistEtapa8(chk.id, {
      usuario: { id: 'aprov-2', name: 'Supervisor Expedição', role: 'admin' },
      parecer: 'Linha de expedição aprovada e liberada.'
    });
    assert.strictEqual(resAprov.success, true);
    assert.strictEqual(resAprov.checklist?.status, 'APROVADO');
    assert.strictEqual(resAprov.checklist?.linhaAptaParaRecebimento, true);
  });
});
