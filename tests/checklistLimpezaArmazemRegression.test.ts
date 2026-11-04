import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import {
  ETAPAS_LIMPEZA_CONFIG,
  ChecklistLimpezaLinha,
  FotoAnexo
} from '../src/components/logisticaArmazem/checklistLimpeza/types';
import {
  ChecklistLimpezaService,
  isUsuarioAutorizadoAprovacaoFilipe
} from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaService';
import { notificationEngine } from '../src/services/notificationEngine';

// Captura de notificações emitidas durante os testes
export const notificacoesEmitidas: any[] = [];
(notificationEngine as any).emitEvent = async (params: any) => {
  notificacoesEmitidas.push(params);
  return 'notif-mock-' + params.deduplicationKey;
};

// Mock para localStorage em ambiente de teste Node.js
class LocalStorageMock {
  private store: Record<string, string> = {};

  getItem(key: string): string | null {
    return this.store[key] || null;
  }

  setItem(key: string, value: string): void {
    this.store[key] = String(value);
  }

  removeItem(key: string): void {
    delete this.store[key];
  }

  clear(): void {
    this.store = {};
  }
}

if (typeof globalThis.localStorage === 'undefined') {
  (globalThis as any).localStorage = new LocalStorageMock();
}

describe('Checklist Operacional de Limpeza da Linha — Responsável Automático e Alerta ao Filipe', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  const fotoFake: FotoAnexo = {
    id: 'f-1',
    url: 'data:image/jpeg;base64,...',
    nomeArquivo: 'inspecao.jpg',
    enviadoEm: new Date().toISOString()
  };

  it('1. Um funcionário inicia o checklist e seu nome/ID é preenchido automaticamente pela autenticação', () => {
    const usuarioLogado = {
      id: 'USR-OPERADOR-101',
      name: 'João Silva',
      username: 'joao.silva',
      role: 'operator'
    };

    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Linha 01 — Rebenefício Geral',
      responsavel: usuarioLogado.name,
      responsavelId: usuarioLogado.id,
      responsavelUsername: usuarioLogado.username,
      dataExecucao: '2026-11-03',
      horarioInicio: '07:30'
    });

    assert.strictEqual(chk.responsavelLimpeza, 'João Silva');
    assert.strictEqual(chk.responsavelId, 'USR-OPERADOR-101');
    assert.strictEqual(chk.responsavelUsername, 'joao.silva');
    assert.strictEqual(chk.horarioInicio, '07:30');
    assert.strictEqual(chk.status, 'EM_ANDAMENTO');
    assert.strictEqual(chk.cicloAprovacao, 1);
    assert.strictEqual(chk.historico[0].usuario, 'João Silva');
    assert.ok(chk.historico[0].detalhes?.includes('@joao.silva'));
  });

  it('2. O responsável permanece correto e preservado após atualização ou novo acesso', () => {
    const usuarioLogado = {
      id: 'USR-OP-55',
      name: 'Maria Oliveira',
      username: 'maria.oliveira'
    };

    const chkOriginal = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Linha 03 — Balança e Embegadeira',
      responsavel: usuarioLogado.name,
      responsavelId: usuarioLogado.id,
      responsavelUsername: usuarioLogado.username
    });

    // Simula recarregamento da página lendo do storage
    const chkRecuperado = ChecklistLimpezaService.getChecklistById(chkOriginal.id);
    assert.ok(chkRecuperado);
    assert.strictEqual(chkRecuperado.responsavelLimpeza, 'Maria Oliveira');
    assert.strictEqual(chkRecuperado.responsavelId, 'USR-OP-55');
    assert.strictEqual(chkRecuperado.responsavelUsername, 'maria.oliveira');
    assert.strictEqual(chkRecuperado.status, 'EM_ANDAMENTO');
  });

  it('3. Outro usuário não consegue assumir ou alterar indevidamente o responsável original do checklist', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Linha 02',
      responsavel: 'Carlos Operador Original',
      responsavelId: 'USR-ORIGINAL-01',
      responsavelUsername: 'carlos.original'
    });

    // Outro operador executa a Etapa 1
    const outroUsuario = {
      id: 'USR-OUTRO-99',
      name: 'Pedro Substituto',
      username: 'pedro.sub'
    };

    const res = ChecklistLimpezaService.atualizarEtapa(chk.id, 1, {
      concluida: true,
      usuarioAtivo: outroUsuario
    });

    assert.strictEqual(res.success, true);
    const atualizado = ChecklistLimpezaService.getChecklistById(chk.id)!;

    // O responsável original da ficha permanece intacto
    assert.strictEqual(atualizado.responsavelLimpeza, 'Carlos Operador Original');
    assert.strictEqual(atualizado.responsavelId, 'USR-ORIGINAL-01');
    assert.strictEqual(atualizado.responsavelUsername, 'carlos.original');

    // Quem executou a etapa fica rastreado no registro individual e no histórico
    assert.strictEqual(atualizado.etapas[1].responsavel, 'Pedro Substituto');
    assert.strictEqual(atualizado.etapas[1].responsavelId, 'USR-OUTRO-99');
    assert.strictEqual(atualizado.historico[0].usuario, 'Pedro Substituto');
  });

  it('4. Ao concluir a etapa 7, a etapa 8 é liberada e o status muda para AGUARDANDO_APROVACAO', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Linha 04',
      responsavel: 'Fábio'
    });

    // Conclui etapas 1 a 6
    ChecklistLimpezaService.atualizarEtapa(chk.id, 1, { concluida: true, responsavel: 'Fábio' });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 2, { concluida: true, responsavel: 'Fábio' });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 3, { concluida: true, responsavel: 'Fábio', foto: fotoFake });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 4, { concluida: true, responsavel: 'Fábio', foto: fotoFake });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 5, { concluida: true, responsavel: 'Fábio', foto: fotoFake });
    ChecklistLimpezaService.atualizarEtapa(chk.id, 6, { concluida: true, responsavel: 'Fábio', foto: fotoFake });

    const antes7 = ChecklistLimpezaService.getChecklistById(chk.id)!;
    assert.strictEqual(antes7.etapaAtualLiberada, 7);
    assert.strictEqual(antes7.status, 'EM_ANDAMENTO');

    // Conclui etapa 7 (Ímãs da balança/embegadeira com foto)
    const res7 = ChecklistLimpezaService.atualizarEtapa(chk.id, 7, {
      concluida: true,
      responsavel: 'Fábio',
      foto: fotoFake
    });

    assert.strictEqual(res7.success, true);
    const depois7 = ChecklistLimpezaService.getChecklistById(chk.id)!;

    // Etapa 8 agora liberada e checklist aguardando aprovação de Filipe
    assert.strictEqual(depois7.etapaAtualLiberada, 8);
    assert.strictEqual(depois7.status, 'AGUARDANDO_APROVACAO');
    assert.strictEqual(depois7.etapas[8].statusEtapa, 'EM_ANDAMENTO');
  });

  it('5. Filipe recebe apenas uma notificação por ciclo de aprovação (sem duplicidade)', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Linha 01',
      responsavel: 'André'
    });

    for (let i = 1; i <= 6; i++) {
      const etapaDef = ETAPAS_LIMPEZA_CONFIG.find(e => e.numero === i)!;
      ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        responsavel: 'André',
        foto: etapaDef.fotoObrigatoria ? fotoFake : undefined
      });
    }

    // Conclusão da etapa 7 -> Dispara primeiro alerta do ciclo 1
    ChecklistLimpezaService.atualizarEtapa(chk.id, 7, {
      concluida: true,
      responsavel: 'André',
      foto: fotoFake
    });

    const c1 = ChecklistLimpezaService.getChecklistById(chk.id)!;
    assert.strictEqual(c1.notificacaoFilipeEnviadaCiclo, 1);

    const notifFilipe = notificacoesEmitidas.find(n => n.dadosRelacionados?.checklistId === chk.id);
    assert.ok(notifFilipe, 'Deve ter emitido a notificação para Filipe');
    assert.strictEqual(notifFilipe.titulo, 'Checklist aguardando aprovação');
    assert.ok(notifFilipe.destinatarios.includes('filipe'));
    assert.strictEqual(notifFilipe.targetView, 'logistica_armazem');
    assert.strictEqual(notifFilipe.targetTab, 'limpeza_linha');
    assert.ok(notifFilipe.mensagem.includes('Linha 01'));
    assert.ok(notifFilipe.mensagem.includes('André'));

    const countAntes = notificacoesEmitidas.filter(n => n.dadosRelacionados?.checklistId === chk.id).length;
    assert.strictEqual(countAntes, 1);

    // Simula recarregamento ou confirmação repetida da etapa 7 ou 8 pelo operador
    ChecklistLimpezaService.atualizarEtapa(chk.id, 8, {
      concluida: true,
      responsavel: 'André'
    });

    const c2 = ChecklistLimpezaService.getChecklistById(chk.id)!;
    // O ciclo permanece 1 e a notificação não foi redisparada
    assert.strictEqual(c2.notificacaoFilipeEnviadaCiclo, 1);
    const countDepois = notificacoesEmitidas.filter(n => n.dadosRelacionados?.checklistId === chk.id).length;
    assert.strictEqual(countDepois, 1, 'Não deve emitir notificação duplicada no mesmo ciclo');
  });

  it('6. Filipe consegue abrir o checklist diretamente pelas referências da notificação', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Linha 05 — Pré-Limpeza e Peneiras',
      responsavel: 'Renato'
    });

    // Simula target guardado pelo clique na notificação
    const mockNotificationDados = {
      checklistId: chk.id,
      linha: chk.linha,
      responsavel: chk.responsavelLimpeza
    };

    assert.strictEqual(mockNotificationDados.checklistId, chk.id);
    const encontrado = ChecklistLimpezaService.getChecklistById(mockNotificationDados.checklistId);
    assert.ok(encontrado);
    assert.strictEqual(encontrado.id, chk.id);
    assert.strictEqual(encontrado.linha, 'Linha 05 — Pré-Limpeza e Peneiras');
  });

  it('7. Validação de segurança no backend: Somente Filipe ou liderança autorizada pode aprovar', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Linha 02',
      responsavel: 'Lucas'
    });

    for (let i = 1; i <= 7; i++) {
      const etapaDef = ETAPAS_LIMPEZA_CONFIG.find(e => e.numero === i)!;
      ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        responsavel: 'Lucas',
        foto: etapaDef.fotoObrigatoria ? fotoFake : undefined
      });
    }

    // Tentativa de aprovação por um operador sem autorização
    const usuarioSemPermissao = {
      id: 'USR-COMUM-01',
      name: 'Operador Comum',
      username: 'operador.comum',
      role: 'operator'
    };

    assert.strictEqual(isUsuarioAutorizadoAprovacaoFilipe(usuarioSemPermissao), false);

    const resAprovNegada = ChecklistLimpezaService.avaliarPorFilipe(chk.id, {
      decisao: 'APROVADO',
      usuarioAprovador: usuarioSemPermissao,
      parecer: 'Tentativa não autorizada'
    });
    assert.strictEqual(resAprovNegada.success, false);
    assert.ok(resAprovNegada.error?.includes('Somente o encarregado Filipe'));

    // Agora o próprio Filipe realiza a aprovação
    const usuarioFilipe = {
      id: 'USR-FILIPE-01',
      name: 'Filipe Encarregado',
      username: 'filipe.encarregado',
      role: 'supervisor'
    };

    assert.strictEqual(isUsuarioAutorizadoAprovacaoFilipe(usuarioFilipe), true);

    const resAprovValida = ChecklistLimpezaService.avaliarPorFilipe(chk.id, {
      decisao: 'APROVADO',
      usuarioAprovador: usuarioFilipe,
      parecer: 'Linha aprovada para reinício da produção.',
      horarioConclusao: '16:00'
    });

    assert.strictEqual(resAprovValida.success, true);
    assert.strictEqual(resAprovValida.checklist?.status, 'APROVADO');
    assert.strictEqual(resAprovValida.checklist?.aprovacaoFinal?.nomeAprovador, 'Filipe Encarregado');
    assert.strictEqual(resAprovValida.checklist?.aprovacaoFinal?.aprovadorId, 'USR-FILIPE-01');
  });

  it('8. A reprovação exige justificativa obrigatória e retorna o fluxo para correção com histórico intacto', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Linha 01',
      responsavel: 'Marcos'
    });

    for (let i = 1; i <= 7; i++) {
      const etapaDef = ETAPAS_LIMPEZA_CONFIG.find(e => e.numero === i)!;
      ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        responsavel: 'Marcos',
        foto: etapaDef.fotoObrigatoria ? fotoFake : undefined
      });
    }

    const usuarioFilipe = {
      id: 'USR-FILIPE-01',
      name: 'Filipe',
      username: 'filipe',
      role: 'supervisor'
    };

    // 1. Reprovação sem justificativa deve falhar
    const resSemParecer = ChecklistLimpezaService.avaliarPorFilipe(chk.id, {
      decisao: 'SOLICITADA_CORRECAO',
      usuarioAprovador: usuarioFilipe,
      parecer: ''
    });
    assert.strictEqual(resSemParecer.success, false);
    assert.ok(resSemParecer.error?.includes('justificativa detalhada'));

    // 2. Reprovação com justificativa apontando a Etapa 6 (batedores)
    const resComParecer = ChecklistLimpezaService.avaliarPorFilipe(chk.id, {
      decisao: 'SOLICITADA_CORRECAO',
      usuarioAprovador: usuarioFilipe,
      parecer: 'Remover películas restantes na caixa de batedores antes de liberar.',
      etapaReprovadaNumero: 6
    });

    assert.strictEqual(resComParecer.success, true);
    const reprovado = resComParecer.checklist!;
    assert.strictEqual(reprovado.status, 'REPROVADO');
    assert.strictEqual(reprovado.etapaAtualLiberada, 6);
    assert.strictEqual(reprovado.etapas[6].statusEtapa, 'REPROVADA');
    assert.strictEqual(reprovado.etapas[6].concluida, false);
    assert.strictEqual(reprovado.etapas[7].statusEtapa, 'BLOQUEADA');
    assert.strictEqual(reprovado.etapas[8].statusEtapa, 'BLOQUEADA');

    // Histórico de auditoria e de aprovações preservados
    assert.strictEqual(reprovado.historicoAprovacoes?.length, 1);
    assert.strictEqual(reprovado.historicoAprovacoes?.[0].decisao, 'SOLICITADA_CORRECAO');
    assert.strictEqual(reprovado.cicloAprovacao, 2); // Ciclo incrementado para 2
    assert.strictEqual(reprovado.notificacaoFilipeEnviadaCiclo, undefined);
  });

  it('9. Após a correção, uma nova notificação é gerada quando o checklist voltar à etapa 8', () => {
    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Linha 04',
      responsavel: 'Gilberto'
    });

    for (let i = 1; i <= 7; i++) {
      const etapaDef = ETAPAS_LIMPEZA_CONFIG.find(e => e.numero === i)!;
      ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
        concluida: true,
        responsavel: 'Gilberto',
        foto: etapaDef.fotoObrigatoria ? fotoFake : undefined
      });
    }

    const usuarioFilipe = {
      id: 'USR-FILIPE-01',
      name: 'Filipe',
      username: 'filipe',
      role: 'admin'
    };

    // Filipe reprova a etapa 7
    ChecklistLimpezaService.avaliarPorFilipe(chk.id, {
      decisao: 'SOLICITADA_CORRECAO',
      usuarioAprovador: usuarioFilipe,
      parecer: 'Ímãs da balança ainda possuem limalha de ferro.',
      etapaReprovadaNumero: 7
    });

    const aposReprov = ChecklistLimpezaService.getChecklistById(chk.id)!;
    assert.strictEqual(aposReprov.cicloAprovacao, 2);
    assert.strictEqual(aposReprov.notificacaoFilipeEnviadaCiclo, undefined);

    // O operador realiza a nova limpeza e reconclui a Etapa 7 com foto
    const resCorrecao = ChecklistLimpezaService.atualizarEtapa(chk.id, 7, {
      concluida: true,
      responsavel: 'Gilberto',
      foto: fotoFake
    });

    assert.strictEqual(resCorrecao.success, true);
    const corrigido = resCorrecao.checklist!;

    // Liberou a etapa 8 e emitiu o alerta do Ciclo 2 para Filipe
    assert.strictEqual(corrigido.etapaAtualLiberada, 8);
    assert.strictEqual(corrigido.status, 'AGUARDANDO_APROVACAO');
    assert.strictEqual(corrigido.notificacaoFilipeEnviadaCiclo, 2);

    // Histórico registra os dois ciclos e as ações correspondentes
    assert.ok(corrigido.historico.some(h => h.acao.includes('Alerta automático emitido para Filipe')));
    assert.ok(corrigido.historico.some(h => h.acao.includes('Correção solicitada por Filipe')));
  });

  it('10. Verificação da interface do checklist com responsável automático e regras de Filipe', () => {
    const tabPath = path.join(process.cwd(), 'src', 'components', 'logisticaArmazem', 'checklistLimpeza', 'ChecklistLimpezaLinhaTab.tsx');
    const tabCode = fs.readFileSync(tabPath, 'utf-8');

    // Responsável identificado via sessão
    assert.ok(tabCode.includes('Identificado via Login Ativo'), 'Deve exibir crachá de identificação automática via login ativo');
    assert.ok(tabCode.includes('nomeUsuarioLogado'), 'Deve vincular ao nomeUsuarioLogado');

    // Validação de Filipe na interface
    assert.ok(tabCode.includes('isAutorizadoFilipe'), 'Deve verificar se o usuário é autorizado a aprovar como Filipe');
    assert.ok(tabCode.includes('Conferência Técnica Restrita ao Encarregado'), 'Deve exibir aviso para usuários sem permissão');
    assert.ok(!tabCode.includes("'Filipe' : `Etapa ${et.numero}`"), 'Etapa 8 não deve ser identificada como Filipe no seletor de etapas');

    // Histórico de pareceres anteriores
    assert.ok(tabCode.includes('historicoAprovacoes'), 'Deve suportar visualização do histórico de pareceres anteriores');
  });
});
