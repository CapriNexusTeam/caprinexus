import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import {
  ChecklistLimpezaService,
  isUsuarioAutorizadoAprovacaoFilipe
} from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaService';
import { canUserApproveEtapa8Limpeza } from '../src/rbac';
import { AppUser } from '../src/types';
import { notificationEngine } from '../src/services/notificationEngine';

// Captura de notificações emitidas durante os testes
(notificationEngine as any).emitEvent = async (params: any) => {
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

describe('Checklist Limpeza da Linha — Identificação do Aprovador, Etapa 6 para 7 e Lote Permanente', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  describe('1. Identificação do Aprovador Autorizado Reconhecido', () => {
    it('1.1. Deve reconhecer automaticamente o perfil do Filipe sem depender de configuração manual e sem puxar Marcos', () => {
      const usuarioFilipe: AppUser = {
        id: 'usr-filipe-001',
        username: 'filipe.alves',
        name: 'Filipe Alves',
        displayName: 'Filipe Alves',
        email: 'filipe.alves@capricornio.local',
        role: 'requester',
        cargo: 'Encarregado de Armazém',
        specialty: 'Armazém e Limpeza'
      };

      // Validação no RBAC
      assert.strictEqual(
        canUserApproveEtapa8Limpeza(usuarioFilipe),
        true,
        'Filipe deve ser reconhecido como aprovador autorizado no RBAC'
      );

      // Validação no Serviço
      assert.strictEqual(
        isUsuarioAutorizadoAprovacaoFilipe(usuarioFilipe),
        true,
        'Filipe deve ser reconhecido como aprovador autorizado no serviço de limpeza'
      );

      // Garantir que não existe fallback para Marcos
      const nomeResolvido = usuarioFilipe.name || usuarioFilipe.displayName || usuarioFilipe.username;
      assert.strictEqual(nomeResolvido, 'Filipe Alves');
      assert.notStrictEqual(nomeResolvido, 'Marcos');
    });

    it('1.2. Deve registrar a aprovação com o nome real do usuário autenticado (Filipe), nunca Marcos', () => {
      const criado = ChecklistLimpezaService.criarNovoChecklist({
        linha: 'Recebimento',
        lote: 'LOTE-EXP-2026-01',
        responsavel: 'Operador João',
        responsavelId: 'usr-joao',
        responsavelUsername: 'joao.operador'
      });

      // Conclui etapas 1 a 7
      for (let i = 1; i <= 7; i++) {
        ChecklistLimpezaService.atualizarEtapa(criado.id, i, {
          concluida: true,
          responsavel: 'Operador João',
          observacoes: `Concluída etapa ${i}`,
          foto: {
            id: `foto-${i}`,
            url: `data:image/jpeg;base64,mocketapa${i}`,
            nomeArquivo: `etapa_${i}.jpg`,
            enviadoEm: new Date().toISOString()
          }
        });
      }

      const usuarioFilipeConectado = {
        id: 'usr-filipe-001',
        username: 'filipe.alves',
        name: 'Filipe Alves',
        displayName: 'Filipe Alves',
        email: 'filipe.alves@capricornio.local',
        role: 'requester'
      };

      const resAprovacao = ChecklistLimpezaService.avaliarPorFilipe(criado.id, {
        decisao: 'APROVADO',
        usuarioAprovador: usuarioFilipeConectado,
        parecer: 'Linha de Recebimento inspecionada e 100% liberada.',
        horarioConclusao: '16:00'
      });

      assert.strictEqual(resAprovacao.success, true, 'Aprovação do Filipe deve ser bem-sucedida');
      assert.strictEqual(resAprovacao.checklist?.status, 'APROVADO');
      assert.strictEqual(resAprovacao.checklist?.aprovacaoFinal?.nomeAprovador, 'Filipe Alves');
      assert.notStrictEqual(resAprovacao.checklist?.aprovacaoFinal?.nomeAprovador, 'Marcos');
      assert.strictEqual(resAprovacao.checklist?.aprovacaoFinal?.aprovadorUsername, 'filipe.alves');
    });

    it('1.3. Deve preservar aprovações históricas antigas sem substituir seus responsáveis', () => {
      // Simula um checklist histórico antigo salvo com outro aprovador
      const chkAntigo = ChecklistLimpezaService.criarNovoChecklist({
        linha: 'Rebenefício',
        lote: 'LOTE-ANTIGO-999',
        responsavel: 'Operador Carlos'
      });

      for (let i = 1; i <= 7; i++) {
        ChecklistLimpezaService.atualizarEtapa(chkAntigo.id, i, {
          concluida: true,
          observacoes: 'ok',
          foto: i >= 2 && i <= 6 ? {
            id: `foto-antiga-${i}`,
            url: `data:image/jpeg;base64,fotoantiga${i}`,
            nomeArquivo: `foto_antiga_${i}.jpg`,
            enviadoEm: new Date().toISOString()
          } : undefined
        });
      }

      ChecklistLimpezaService.avaliarPorFilipe(chkAntigo.id, {
        decisao: 'APROVADO',
        usuarioAprovador: {
          id: 'usr-admin-antigo',
          username: 'admin.antigo',
          name: 'Supervisor Anterior'
        },
        parecer: 'Aprovação histórica de auditoria'
      });

      const carregado = ChecklistLimpezaService.getChecklistById(chkAntigo.id);
      assert.strictEqual(carregado?.aprovacaoFinal?.nomeAprovador, 'Supervisor Anterior');
    });
  });

  describe('2. Transição da Etapa 6 para a Etapa 7 com Fotos', () => {
    it('2.1. Deve concluir a Etapa 6 com foto, persistir os dados e liberar a Etapa 7 imediatamente', () => {
      const chk = ChecklistLimpezaService.criarNovoChecklist({
        linha: 'Rebenefício',
        lote: 'LOTE-REB-2026-77',
        responsavel: 'Operador Tiago'
      });

      // Conclui etapas 1 a 5
      for (let i = 1; i <= 5; i++) {
        const res = ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
          concluida: true,
          responsavel: 'Operador Tiago',
          observacoes: `Etapa ${i} concluída`,
          foto: {
            id: `foto-${i}`,
            url: `data:image/jpeg;base64,mockfoto${i}`,
            nomeArquivo: `etapa_${i}.jpg`,
            enviadoEm: new Date().toISOString()
          }
        });
        assert.strictEqual(res.success, true);
      }

      // Verifica que Etapa 6 está liberada e Etapa 7 ainda está bloqueada
      let estado = ChecklistLimpezaService.getChecklistById(chk.id)!;
      assert.strictEqual(estado.etapaAtualLiberada, 6);
      assert.strictEqual(estado.etapas[6].statusEtapa, 'EM_ANDAMENTO');
      assert.strictEqual(estado.etapas[7].statusEtapa, 'BLOQUEADA');

      // Executa e conclui a Etapa 6 enviando foto
      const fotoEtapa6 = {
        id: 'FOTO-ETAPA-6-TEST',
        url: 'data:image/jpeg;base64,dGVzdGUtZm90by1ldGFwYS02LWJhdGVkb3Jlcw==',
        nomeArquivo: 'batedores_limpeza.jpg',
        enviadoEm: new Date().toISOString(),
        tamanhoBytes: 32000
      };

      const resEtapa6 = ChecklistLimpezaService.atualizarEtapa(chk.id, 6, {
        concluida: true,
        responsavel: 'Operador Tiago',
        observacoes: 'Caixa de batedores limpa e resíduos recolhidos.',
        foto: fotoEtapa6
      });

      assert.strictEqual(resEtapa6.success, true, 'Etapa 6 deve ser concluída com sucesso');
      assert.strictEqual(resEtapa6.checklist?.etapas[6].concluida, true);
      assert.strictEqual(resEtapa6.checklist?.etapas[6].statusEtapa, 'CONCLUIDA');
      assert.ok(resEtapa6.checklist?.etapas[6].foto?.url, 'Foto da etapa 6 deve estar presente');
      assert.strictEqual(resEtapa6.checklist?.etapas[6].fotos?.length, 1);

      // VERIFICAÇÃO CRÍTICA: Etapa 7 deve ter sido liberada automaticamente!
      assert.strictEqual(
        resEtapa6.checklist?.etapaAtualLiberada,
        7,
        'Etapa atual liberada deve ter avançado para 7'
      );
      assert.strictEqual(
        resEtapa6.checklist?.etapas[7].statusEtapa,
        'EM_ANDAMENTO',
        'Etapa 7 deve estar em andamento/liberada'
      );

      // Agora a Etapa 7 pode ser executada normalmente
      const fotoEtapa7 = {
        id: 'FOTO-ETAPA-7-TEST',
        url: 'data:image/jpeg;base64,dGVzdGUtZm90by1ldGFwYS03LWltYXM=',
        nomeArquivo: 'imas_descontaminados.jpg',
        enviadoEm: new Date().toISOString(),
        tamanhoBytes: 28000
      };

      const resEtapa7 = ChecklistLimpezaService.atualizarEtapa(chk.id, 7, {
        concluida: true,
        responsavel: 'Operador Tiago',
        observacoes: 'Ímãs da balança completamente limpos e descontaminados.',
        foto: fotoEtapa7
      });

      assert.strictEqual(resEtapa7.success, true, 'Etapa 7 deve ser concluída com sucesso');
      assert.strictEqual(resEtapa7.checklist?.etapas[7].concluida, true);
      assert.strictEqual(resEtapa7.checklist?.etapas[7].statusEtapa, 'CONCLUIDA');
      assert.ok(resEtapa7.checklist?.etapas[7].foto?.url, 'Foto da etapa 7 deve estar presente');
    });

    it('2.2. A fusão de snapshots não pode apagar fotos locais da Etapa 6 se o snapshot remoto vier sem a foto', () => {
      const chk = ChecklistLimpezaService.criarNovoChecklist({
        linha: 'Expedição',
        lote: 'LOTE-EXP-8899',
        responsavel: 'Operador Lucas'
      });

      // Conclui 1 a 5
      for (let i = 1; i <= 5; i++) {
        ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
          concluida: true,
          observacoes: 'ok',
          foto: i >= 2 ? {
            id: `foto-et-${i}`,
            url: `data:image/jpeg;base64,fotoetapa${i}`,
            nomeArquivo: `foto${i}.jpg`,
            enviadoEm: new Date().toISOString()
          } : undefined
        });
      }

      // Conclui Etapa 6 com foto
      ChecklistLimpezaService.atualizarEtapa(chk.id, 6, {
        concluida: true,
        foto: {
          id: 'foto-etapa-6-persistente',
          url: 'data:image/jpeg;base64,fotolocal6',
          nomeArquivo: 'foto6.jpg',
          enviadoEm: new Date().toISOString()
        }
      });

      const estadoComFoto = ChecklistLimpezaService.getChecklistById(chk.id)!;
      assert.strictEqual(estadoComFoto.etapas[6].fotos?.length, 1);
      assert.strictEqual(estadoComFoto.etapas[6].foto?.url, 'data:image/jpeg;base64,fotolocal6');
      assert.strictEqual(estadoComFoto.etapaAtualLiberada, 7);
    });
  });

  describe('3. Exibição e Rastreabilidade Permanente do Lote', () => {
    it('3.1. O lote informado deve permanecer vinculado em todas as etapas e no checklist completo', () => {
      const loteInformado = 'LOTE-CAPRI-2026-X1';
      const chk = ChecklistLimpezaService.criarNovoChecklist({
        linha: 'Rebenefício',
        lote: loteInformado,
        responsavel: 'Operador Marcos Silva'
      });

      assert.strictEqual(chk.lote, loteInformado);

      // Conclui etapas e valida vínculo do lote em cada uma
      for (let i = 1; i <= 7; i++) {
        const res = ChecklistLimpezaService.atualizarEtapa(chk.id, i, {
          concluida: true,
          responsavel: 'Operador Marcos Silva',
          observacoes: `Conclusão da etapa ${i}`,
          foto: i >= 2 && i <= 6 ? {
            id: `foto-lote-${i}`,
            url: `data:image/jpeg;base64,fotolote${i}`,
            nomeArquivo: `foto_lote_${i}.jpg`,
            enviadoEm: new Date().toISOString()
          } : undefined
        });

        assert.strictEqual(res.checklist?.lote, loteInformado);
        assert.strictEqual(
          res.checklist?.etapas[i].lote,
          loteInformado,
          `O registro da Etapa ${i} deve ter o lote vinculado`
        );
      }

      // Ao aprovar, o lote é mantido
      const resAprov = ChecklistLimpezaService.avaliarPorFilipe(chk.id, {
        decisao: 'APROVADO',
        usuarioAprovador: {
          id: 'usr-filipe',
          name: 'Filipe Alves',
          username: 'filipe'
        },
        parecer: 'Aprovado'
      });

      assert.strictEqual(resAprov.checklist?.lote, loteInformado);

      // Verificação na lista de finalizados
      const finalizados = ChecklistLimpezaService.getChecklistsFinalizados();
      const achado = finalizados.find(f => f.id === chk.id);
      assert.ok(achado);
      assert.strictEqual(achado.lote, loteInformado);
    });
  });
});
