// tests/sincronizacaoGeralPcMobile.test.ts
// Suíte isolada (offline/mockada, zero conexão real) validando as correções de sincronização PC ↔ Mobile

import './setupMockStorage';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { db, storage } from '../src/services/firebaseConfig';
import { almoxarifadoService } from '../src/services/almoxarifadoService';
import { manutencaoService } from '../src/services/manutencaoService';
import { ChecklistLimpezaService } from '../src/components/logisticaArmazem/checklistLimpeza/checklistLimpezaService';
import { FotoAnexo } from '../src/components/logisticaArmazem/checklistLimpeza/types';
import {
  saveRegistroOperacional,
  flushPendingRegistrosOperacionais,
  loadLocalRegistrosOperacionais,
  REGISTRO_OPERACIONAL_OUTBOX_KEY
} from '../src/components/produtividadeOperacional/services/registroOperacionalService';
import { MercadoInternoService } from '../src/components/classificacao/mercadoInterno/mercadoInternoService';
import { notificationEngine } from '../src/services/notificationEngine';
import { salvarDocumentoFirestore } from '../src/components/patioLogistica/patioLogisticaService';
import { updateCheckerService } from '../src/services/updateCheckerService';
import { deleteNcAc2FotoEvidencia } from '../src/services/ncAc2Data';

// Silencia emissão real de notificações no Firebase durante os testes
(notificationEngine as any).emitEvent = async () => 'notif-mock';

const createMockWindow = () => {
  const listeners = new Map<string, Set<Function>>();
  return {
    addEventListener: (ev: string, fn: Function) => {
      if (!listeners.has(ev)) listeners.set(ev, new Set());
      listeners.get(ev)!.add(fn);
    },
    removeEventListener: (ev: string, fn: Function) => {
      listeners.get(ev)?.delete(fn);
    },
    dispatchEvent: (evt: any) => {
      listeners.get(evt?.type)?.forEach(fn => {
        try { fn(evt); } catch {}
      });
      return true;
    },
    CustomEvent: class CustomEventMock {
      type: string;
      detail: any;
      constructor(type: string, init?: { detail?: any }) {
        this.type = type;
        this.detail = init?.detail;
      }
    }
  };
};

test('Sincronização Geral PC ↔ Mobile — Suite de Contratos, Regras, Offline Outbox e Storage', async (t) => {
  const origCollection = (db as any).collection;
  const origRunTransaction = (db as any).runTransaction;
  const origStorageRef = (storage as any)?.ref;
  const origWindow = (globalThis as any).window;
  const origCustomEvent = (globalThis as any).CustomEvent;

  t.after(() => {
    (db as any).collection = origCollection;
    (db as any).runTransaction = origRunTransaction;
    if (storage) (storage as any).ref = origStorageRef;
    (globalThis as any).window = origWindow;
    (globalThis as any).CustomEvent = origCustomEvent;
  });

  await t.test('1. firestore.rules: todas as coleções ativas possuem regra antes do catch-all padrão', () => {
    const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
    const rules = fs.readFileSync(rulesPath, 'utf8');
    const denyCatchAllIdx = rules.indexOf('match /{document=**}');
    assert.ok(denyCatchAllIdx > 0, 'Deve existir match catch-all padrão');

    const colecoesObrigatorias = [
      'rdv_records',
      'rdv_logs',
      'rdv_sugestoes',
      'absenteismo_registros',
      'absenteismo_ferias',
      'absenteismo_desligados',
      'avaliacao_desempenho',
      'cafe_terceiros',
      'manutencao_preventivas',
      'necessidade_compra_sugestoes',
      'necessidade_compra_logs',
      'boletim_producao',
      'warehouse_sugestoes',
      'warehouse_logs',
      'user_push_subscriptions'
    ];

    for (const col of colecoesObrigatorias) {
      const idx = rules.indexOf(`match /${col}/`);
      assert.ok(idx > 0 && idx < denyCatchAllIdx, `Coleção ${col} deve ter regra explícita antes do catch-all`);
    }
  });

  await t.test('2. Checklist Limpeza: Etapa 8 faz offload de fotos > 700KB para Storage e exclui órfãos + tombstone evita ressurreição', async () => {
    localStorage.clear();
    const uploadedPaths: string[] = [];
    const deletedPaths: string[] = [];
    const savedRemoteDocs: Record<string, any> = {};
    const deletedRemoteIds: string[] = [];

    const mockWin = createMockWindow();
    (globalThis as any).window = mockWin;
    (globalThis as any).CustomEvent = mockWin.CustomEvent;

    (storage as any).ref = (storagePath: string) => ({
      putString: async () => {
        uploadedPaths.push(storagePath);
      },
      getDownloadURL: async () => `https://mock-storage.local/${encodeURIComponent(storagePath)}`,
      delete: async () => {
        deletedPaths.push(storagePath);
      }
    });

    (db as any).collection = (name: string) => ({
      doc: (id: string) => ({
        set: async (data: any) => {
          savedRemoteDocs[`${name}/${id}`] = data;
        },
        delete: async () => {
          deletedRemoteIds.push(id);
          delete savedRemoteDocs[`${name}/${id}`];
        }
      }),
      get: async () => ({
        docs: Object.entries(savedRemoteDocs).map(([k, v]) => ({ id: k.split('/')[1], data: () => v }))
      })
    });

    const chk = ChecklistLimpezaService.criarNovoChecklist({
      linha: 'Recebimento',
      lote: 'LOTE-SYNC-ET8',
      responsavel: 'Operador Mobile'
    });

    // Gera 5 fotos grandes (~160KB cada) na Etapa 8 para ultrapassar 700KB no documento
    const bigBase64 = 'data:image/jpeg;base64,' + 'A'.repeat(160_000);
    const items = ['item_1', 'item_2', 'item_3', 'item_4', 'item_5'];
    for (let i = 0; i < items.length; i++) {
      const foto: FotoAnexo = {
        id: `FOTO-ET8-${i + 1}`,
        url: bigBase64,
        nomeArquivo: `etapa8_${i + 1}.jpg`,
        enviadoEm: new Date().toISOString(),
        tamanhoBytes: 160_000
      };
      const res = ChecklistLimpezaService.salvarFotoItemEtapa8(chk.id, items[i], foto, {
        username: 'op_mobile',
        name: 'Operador Mobile'
      });
      assert.equal(res.success, true);
    }

    const atualizado = ChecklistLimpezaService.getChecklistById(chk.id)!;
    const persistRes = await ChecklistLimpezaService.confirmarPersistenciaNoServidor(atualizado);
    assert.equal(persistRes.success, true);
    assert.ok(uploadedPaths.length >= 5, 'Deve enviar todas as fotos pesadas da Etapa 8 para o Storage');

    const etapa8 = persistRes.checklist!.etapas[8]!;
    Object.values(etapa8.itensLimpezaCompleta || {}).forEach(it => {
      assert.ok(it.foto?.url.startsWith('https://mock-storage.local/'), 'URL da Etapa 8 deve apontar para o Storage após offload');
      assert.ok(it.foto?.storagePath, 'storagePath deve ser preservado para futura limpeza');
    });

    // Persistir checklist com storagePaths no localStorage e excluir foto + checklist
    const listaComStorage = ChecklistLimpezaService.getChecklists().map(c => c.id === chk.id ? persistRes.checklist! : c);
    ChecklistLimpezaService.salvarChecklists(listaComStorage);

    const remFoto = ChecklistLimpezaService.removerFotoItemLimpezaCompletaEtapa8(chk.id, 'item_1');
    assert.equal(remFoto.success, true);
    assert.ok(deletedPaths.some(p => p.includes('FOTO-ET8-1')), 'Remoção de foto na Etapa 8 deve apagar arquivo no Storage');

    const excl = ChecklistLimpezaService.excluirChecklist(chk.id, { permitirAprovados: true });
    assert.equal(excl.success, true);
    assert.ok(deletedPaths.some(p => p.includes('FOTO-ET8-2')), 'Exclusão de checklist deve remover fotos restantes do Storage');
    assert.ok(deletedRemoteIds.includes(chk.id), 'Exclusão deve propagar remoção ao Firestore');

    const tombstonesRaw = localStorage.getItem('capricornio_armazem_checklist_limpeza_tombstones_v1');
    assert.ok(tombstonesRaw && tombstonesRaw.includes(chk.id), 'Tombstone deve impedir ressurreição do checklist excluído');
  });

  await t.test('3. Almoxarifado e OS: exclusão é atômica e respeita allow delete: if false via soft-estorno sem corromper saldo', async () => {
    const itensStore: Record<string, any> = {
      'item-1': { id: 'item-1', codigo: 'PEC-01', estoqueAtual: 8, quantidade: 8, estoqueMinimo: 2, status: 'OK' }
    };
    const movsStore: Record<string, any> = {
      'mov-1': { id: 'mov-1', itemId: 'item-1', codigo: 'PEC-01', tipo: 'SAIDA', quantidade: 2, isEstornadoTotal: false, saldoEstornavel: 2 }
    };

    let txCount = 0;
    (db as any).runTransaction = async (fn: (tx: any) => Promise<void>) => {
      txCount++;
      const stagingItens = JSON.parse(JSON.stringify(itensStore));
      const stagingMovs = JSON.parse(JSON.stringify(movsStore));

      const tx = {
        get: async (ref: any) => {
          const data = ref._col === 'almoxarifado_itens' ? stagingItens[ref._id] : stagingMovs[ref._id];
          return { exists: Boolean(data), data: () => data };
        },
        update: (ref: any, patch: any) => {
          if (ref._col === 'almoxarifado_itens') {
            stagingItens[ref._id] = { ...stagingItens[ref._id], ...patch };
          } else {
            stagingMovs[ref._id] = { ...stagingMovs[ref._id], ...patch };
          }
        },
        delete: () => {
          // Simula firestore.rules allow delete: if false
          const err: any = new Error('Missing or insufficient permissions');
          err.code = 'permission-denied';
          throw err;
        }
      };

      await fn(tx);
      // Commit atômico apenas se fn não lançar erro
      Object.assign(itensStore, stagingItens);
      Object.assign(movsStore, stagingMovs);
    };

    (db as any).collection = (colName: string) => ({
      doc: (id: string) => ({ _col: colName, _id: id })
    });

    (almoxarifadoService as any).itens = [{ ...itensStore['item-1'] }];
    (almoxarifadoService as any).movimentacoes = [{ ...movsStore['mov-1'] }];

    await almoxarifadoService.deleteMovimentacao('mov-1', true);
    assert.equal(txCount, 2, 'Deve tentar delete em transação e fazer fallback para estorno lógico atômico');
    assert.equal(itensStore['item-1'].estoqueAtual, 10, 'Saldo deve voltar de 8 para 10 atomicamente');
    assert.equal(movsStore['mov-1'].statusEstorno, 'EXCLUIDO_LOGICO');
    assert.equal(movsStore['mov-1'].isEstornadoTotal, true);
    assert.equal(almoxarifadoService.getMovimentacoes().length, 0);

    // Ordem de Serviço: exclusão é idempotente (segunda chamada de outro dispositivo não estorna em dobro)
    const ordensStore: Record<string, any> = {
      'os-1': { id: 'os-1', numeroOs: 101, equipamento: 'Elevador 01', status: 'ABERTA', excluido: false, pecasUtilizadas: [] }
    };
    (db as any).runTransaction = async (fn: (tx: any) => Promise<void>) => {
      const tx = {
        get: async (ref: any) => ({ exists: Boolean(ordensStore[ref._id]), data: () => ordensStore[ref._id] }),
        update: (ref: any, patch: any) => { ordensStore[ref._id] = { ...ordensStore[ref._id], ...patch }; }
      };
      await fn(tx);
    };
    (db as any).collection = (colName: string) => ({
      doc: (id: string) => ({
        _col: colName,
        _id: id,
        delete: async () => {
          const err: any = new Error('permission-denied');
          err.code = 'permission-denied';
          throw err;
        }
      })
    });
    (manutencaoService as any).ordens = [{ ...ordensStore['os-1'] }];
    await manutencaoService.excluirOrdem('os-1', 'Técnico PC');
    assert.equal(ordensStore['os-1'].excluido, true);
    assert.equal(ordensStore['os-1'].status, 'CANCELADA');
    assert.equal(manutencaoService.getOrdens().length, 0);
  });

  await t.test('4. Produtividade Operacional e Mercado Interno: outbox offline guarda alterações e sincroniza na reconexão', async () => {
    localStorage.clear();
    const mockWin = createMockWindow();
    (globalThis as any).window = mockWin;
    (globalThis as any).CustomEvent = mockWin.CustomEvent;

    let failRemote = true;
    const remoteSaved: Record<string, any> = {};

    (db as any).collection = (col: string) => ({
      doc: (id: string) => ({
        set: async (data: any) => {
          if (failRemote) throw new Error('network-offline');
          remoteSaved[`${col}/${id}`] = data;
        },
        delete: async () => {
          if (failRemote) throw new Error('network-offline');
          delete remoteSaved[`${col}/${id}`];
        }
      })
    });

    // Simula gravação com celular sem internet
    await saveRegistroOperacional({
      id: 'reg-op-g1',
      guiaId: 'g1',
      numeroGuia: '100/26',
      cliente: 'Cliente Teste',
      volumeProgramadoSacas: 500,
      abertura: {
        iniciado: true,
        dataHoraAbertura: new Date().toISOString(),
        usuarioAbertura: 'Mobile',
        pesoReferenciaSacaKg: 60,
        quantidadePrevistaSacas: 500,
        guiaServicoFormatada: '100/26',
        certificadoRfaConfirmado: false,
        classificadorPeneirasAlvo: [],
        mesasEletronicas: [],
        peneirasAlvo: [],
        distribuicaoPercentualPrevista: {},
        parametrosReferencia: { defeitosMaximos: 12, umidadeAlvo: 11.5, tipoCafe: 'Arábica' },
        instrucoesMaquinacao: '',
        observacoesQualidade: '',
        statusAbertura: 'RASCUNHO'
      }
    } as any);

    assert.equal(Object.keys(remoteSaved).length, 0);
    const outboxBefore = JSON.parse(localStorage.getItem(REGISTRO_OPERACIONAL_OUTBOX_KEY) || '{}');
    assert.ok(outboxBefore['reg-op-g1'], 'Deve manter registro pendente no outbox enquanto offline');
    assert.ok(loadLocalRegistrosOperacionais()['g1'], 'Dados locais preservados no dispositivo');

    await MercadoInternoService.persistProcesso({
      id: 'mi-proc-1',
      guiaNumero: '200/26',
      cliente: 'Cliente MI',
      current_stage: 'preparacao',
      checklist: [],
      documentos: [],
      historico: [],
      criadoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString()
    } as any);

    // Reconexão da internet
    failRemote = false;
    const syncedOp = await flushPendingRegistrosOperacionais();
    const syncedMi = await MercadoInternoService.flushOutbox();

    assert.equal(syncedOp, 1);
    assert.equal(syncedMi, 1);
    assert.ok(remoteSaved['rebeneficio_registros_operacionais/reg-op-g1'], 'Outbox de Produtividade deve sincronizar ao reconectar');
    assert.ok(remoteSaved['expedicao_mi_processos/mi-proc-1'], 'Outbox de Mercado Interno deve sincronizar ao reconectar');
    assert.deepEqual(JSON.parse(localStorage.getItem(REGISTRO_OPERACIONAL_OUTBOX_KEY) || '{}'), {});
  });

  await t.test('5. Pátio, Boletim Diário, FOG e Manutenção: contratos estáticos sem truncamento nem reseed destrutivo', () => {
    const patioSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/patioLogistica/patioLogisticaService.ts'), 'utf8');
    assert.equal(patioSrc.includes('slice(-10)'), false, 'Pátio não deve truncar fotos com slice(-10)');
    assert.equal(patioSrc.includes('slice(-8)'), false, 'Pátio não deve truncar checklists com slice(-8)');
    assert.equal(patioSrc.includes('f.photos?.length'), false, 'Merge do Pátio não deve priorizar quantidade de fotos acima de timestamp');
    assert.ok(patioSrc.includes('offloadFotosPatioParaStorage'), 'Pátio deve enviar fotos grandes para Storage');
    assert.ok(patioSrc.includes('mergeTursoAndFirestoreByTimestamp'), 'Veículos/checklists/motoristas devem mesclar Turso + Firestore por timestamp');

    const fbSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/services/firebaseService.ts'), 'utf8');
    assert.ok(fbSrc.includes('commitBoletimFirestoreChunks'), 'Boletim Diário em lote deve espelhar no Firestore');

    const fogSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/fog/useTursoFogApplications.ts'), 'utf8');
    assert.ok(fogSrc.includes('SEEDED_FLAG_KEY'), 'FOG não deve re-popular dados iniciais após exclusões');
    assert.ok(fogSrc.includes('visibilitychange') && fogSrc.includes('systemSyncService'), 'FOG deve despertar em visibilidade e sync bus');

    const manutSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/services/manutencaoService.ts'), 'utf8');
    assert.equal(manutSrc.includes("'_configuracoes'"), false, 'Manutenção não deve gravar sequenciador em coleção bloqueada _configuracoes');
  });

  await t.test('6. Checklist Limpeza Etapa 8: merge granular preserva itens/fotos concorrentes entre Desktop e Mobile', async () => {
    localStorage.clear();
    const mockWin = createMockWindow();
    (globalThis as any).window = mockWin;
    (globalThis as any).CustomEvent = mockWin.CustomEvent;

    let snapshotCb: ((snap: any) => void) | null = null;
    const savedRemoteDocs: Record<string, any> = {};

    (db as any).collection = (name: string) => ({
      onSnapshot: (cb: (snap: any) => void) => {
        snapshotCb = cb;
        return () => {};
      },
      doc: (id: string) => ({
        set: async (data: any) => {
          savedRemoteDocs[`${name}/${id}`] = data;
        }
      }),
      get: async () => ({ docs: [] })
    });

    const checklistId = 'chk-et8-concurrent';
    const baseChecklist: any = {
      id: checklistId,
      linha: 'Recebimento',
      lote: 'LOTE-CONC-1',
      data: '2026-11-11',
      horarioCriacao: '10:00',
      responsavel: 'Equipe',
      status: 'EM_ANDAMENTO',
      etapaAtualLiberada: 8,
      criadoEm: '2026-11-11T10:00:00.000Z',
      atualizadoEm: '2026-11-11T10:05:00.000Z',
      etapas: {
        7: { numero: 7, concluida: true, statusEtapa: 'CONCLUIDA', dataHoraConclusao: '2026-11-11T10:04:00.000Z' },
        8: {
          numero: 8,
          checklistId,
          etapaId: `${checklistId}_etapa_8`,
          concluida: false,
          statusEtapa: 'EM_ANDAMENTO',
          itensLimpezaCompleta: {
            moega: {
              id: 'moega',
              numeroItem: 1,
              titulo: 'Moega',
              orientacaoFoto: 'Moega',
              concluido: true,
              dataHora: '2026-11-11T10:06:00.000Z',
              foto: {
                id: 'foto-mobile-moega',
                url: 'https://storage.local/moega.jpg',
                nomeArquivo: 'moega.jpg',
                enviadoEm: '2026-11-11T10:06:00.000Z',
                salvaNoServidor: false
              }
            }
          },
          fotos: [
            {
              id: 'foto-mobile-moega',
              url: 'https://storage.local/moega.jpg',
              nomeArquivo: 'moega.jpg',
              enviadoEm: '2026-11-11T10:06:00.000Z',
              salvaNoServidor: false
            }
          ]
        }
      },
      historico: []
    };

    localStorage.setItem('capricornio_armazem_checklist_limpeza_v1', JSON.stringify([baseChecklist]));

    // Simula alteração concorrente chegada do Desktop no item "pe_elevador" enquanto Mobile tinha "moega"
    const remoteChecklist: any = {
      ...baseChecklist,
      atualizadoEm: '2026-11-11T10:07:00.000Z',
      etapas: {
        ...baseChecklist.etapas,
        8: {
          numero: 8,
          checklistId,
          etapaId: `${checklistId}_etapa_8`,
          concluida: false,
          statusEtapa: 'EM_ANDAMENTO',
          itensLimpezaCompleta: {
            pe_elevador: {
              id: 'pe_elevador',
              numeroItem: 3,
              titulo: 'Pé do elevador',
              orientacaoFoto: 'Pé do elevador',
              concluido: true,
              dataHora: '2026-11-11T10:07:00.000Z',
              foto: {
                id: 'foto-desktop-elevador',
                url: 'https://storage.local/elevador.jpg',
                nomeArquivo: 'elevador.jpg',
                enviadoEm: '2026-11-11T10:07:00.000Z',
                salvaNoServidor: true
              }
            }
          },
          fotos: [
            {
              id: 'foto-desktop-elevador',
              url: 'https://storage.local/elevador.jpg',
              nomeArquivo: 'elevador.jpg',
              enviadoEm: '2026-11-11T10:07:00.000Z',
              salvaNoServidor: true
            }
          ]
        }
      }
    };

    (ChecklistLimpezaService as any).cleanupWindowListeners?.();
    (ChecklistLimpezaService as any).cleanupWindowListeners = null;
    (ChecklistLimpezaService as any).isSyncInitialized = false;
    ChecklistLimpezaService.initRealtimeFirestore();
    assert.ok(snapshotCb, 'Deve registrar snapshot listener');
    snapshotCb!({
      docs: [{ id: checklistId, data: () => remoteChecklist }]
    });

    const merged = ChecklistLimpezaService.getChecklistById(checklistId);
    assert.ok(merged, 'Checklist mesclado deve estar salvo localmente');
    const itensEt8 = merged!.etapas[8]?.itensLimpezaCompleta || {};
    assert.equal(itensEt8.moega?.concluido, true, 'Item concluído no Mobile deve ser preservado');
    assert.equal(itensEt8.moega?.foto?.id, 'foto-mobile-moega');
    assert.equal(itensEt8.pe_elevador?.concluido, true, 'Item concluído no Desktop deve ser preservado');
    assert.equal(itensEt8.pe_elevador?.foto?.id, 'foto-desktop-elevador');

    (ChecklistLimpezaService as any).cleanupWindowListeners?.();
    (ChecklistLimpezaService as any).cleanupWindowListeners = null;
    (ChecklistLimpezaService as any).isSyncInitialized = false;
  });

  await t.test('7. Pátio Logística: pdfsVinculados pesados vão para Storage e mantêm base64 em caso de falha', async () => {
    localStorage.clear();
    const mockWin = createMockWindow();
    (globalThis as any).window = mockWin;
    (globalThis as any).CustomEvent = mockWin.CustomEvent;

    const uploadedPdfPaths: string[] = [];
    const savedDocs: Record<string, any> = {};
    let failStorage = false;

    (storage as any).ref = (storagePath: string) => ({
      putString: async () => {
        if (failStorage) throw new Error('storage-offline');
        uploadedPdfPaths.push(storagePath);
      },
      getDownloadURL: async () => `https://mock-storage.local/${encodeURIComponent(storagePath)}`
    });

    (db as any).collection = (col: string) => ({
      doc: (id: string) => ({
        set: async (data: any) => {
          savedDocs[`${col}/${id}`] = data;
        }
      })
    });

    const heavyPdfBase64 = 'data:application/pdf;base64,' + 'P'.repeat(800_000);
    const docBase: any = {
      id: 'patio-doc-pdf-1',
      status: 'rascunho',
      movementType: 'Exit / Saída',
      contract: 'CT-1',
      reference: 'REF-1',
      booking: 'BK-1',
      vessel: 'NAVIO',
      destination: 'SANTOS',
      oic: 'OIC-1',
      container: 'CONT-1',
      temporarySeal: 'L1',
      finalSeal: 'L2',
      truck: 'ABC1234',
      trailer: 'DEF5678',
      quantity: 100,
      unit: 'Sacas',
      netWeight: 6000,
      carrier: 'Transp',
      driver: 'Motorista',
      location: 'Armazem 1',
      date: '2026-11-11',
      customerEmail: 'a@b.com',
      containerChecklist: {},
      photos: [],
      criadoEm: new Date().toISOString(),
      pdfsVinculados: [
        {
          id: 'pdf-1',
          nome: 'romaneio.pdf',
          tamanho: 800_000,
          base64: heavyPdfBase64,
          dataUpload: new Date().toISOString()
        }
      ]
    };

    await salvarDocumentoFirestore(docBase);
    assert.equal(uploadedPdfPaths.length, 1);
    assert.equal(uploadedPdfPaths[0], 'patio_pdfs/patio-doc-pdf-1/pdf-1.pdf');
    const persisted = savedDocs['patio_documentacao/patio-doc-pdf-1'];
    assert.ok(persisted);
    assert.ok(String(persisted.pdfsVinculados[0].url).startsWith('https://mock-storage.local/'), 'URL remota do Storage deve ser gravada');
    assert.equal(persisted.pdfsVinculados[0].base64, undefined, 'Base64 inline deve ser removido após offload');

    // Caso de falha no Storage: não descartar base64
    failStorage = true;
    await salvarDocumentoFirestore({ ...docBase, id: 'patio-doc-pdf-fail' });
    const persistedFail = savedDocs['patio_documentacao/patio-doc-pdf-fail'];
    assert.equal(persistedFail.pdfsVinculados[0].base64, heavyPdfBase64, 'Base64 deve ser preservado quando upload falhar');
  });

  await t.test('8. NC/AC2, PWA Service Worker e Sidebar Manual Sync: contratos de atualização e limpeza', async () => {
    // Verifica que deleteNcAc2FotoEvidencia aciona storage.ref().delete() (com storage mockado sem conexão real)
    const deletedPaths: string[] = [];
    (storage as any).ref = (storagePath: string) => ({
      delete: async () => {
        deletedPaths.push(storagePath);
      }
    });
    await deleteNcAc2FotoEvidencia('nc-1', 'ev-99');
    assert.ok(deletedPaths.includes('nc_ac2_evidencias/nc-1/ev-99.jpg'), 'deleteNcAc2FotoEvidencia deve remover objeto no Storage');

    const ncSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/services/ncAc2Data.ts'), 'utf8');
    const delFnStart = ncSrc.indexOf('export async function deleteNcAc2FromFirestore');
    const delFnSlice = ncSrc.slice(delFnStart, delFnStart + 1500);
    assert.ok(delFnSlice.includes('deleteNcAc2FotoEvidencia'), 'Exclusão de NC/AC2 deve acionar limpeza das evidências no Storage e coleção auxiliar');

    // Contratos de PWA (public/sw.js, updateCheckerService.ts e src/main.tsx)
    const swSrc = fs.readFileSync(path.resolve(process.cwd(), 'public/sw.js'), 'utf8');
    assert.ok(swSrc.includes("'/?source=pwa'"), 'SW deve pré-cachear shell /?source=pwa do manifest');
    assert.ok(swSrc.includes('ignoreSearch: true'), 'Fallback offline do SW deve ignorar query params de rota');
    const installBlock = swSrc.slice(swSrc.indexOf("addEventListener('install'"), swSrc.indexOf("addEventListener('activate'"));
    assert.equal(installBlock.includes('skipWaiting'), false, 'Evento install do SW jamais deve chamar skipWaiting automaticamente');
    const messageBlock = swSrc.slice(swSrc.indexOf("addEventListener('message'"), swSrc.indexOf("addEventListener('fetch'"));
    assert.ok(messageBlock.includes('SKIP_WAITING') && messageBlock.includes('self.skipWaiting()'), 'SW deve ativar apenas sob SKIP_WAITING explícito');

    // Verifica que UpdateCheckerService não curto-circuita /version.json quando reg.waiting existe
    const origNavDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
    const origFetch = (globalThis as any).fetch;
    let updateCalled = false;
    let fetchedVersion = false;
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: {
        serviceWorker: {
          getRegistrations: async () => ([
            {
              waiting: { postMessage: () => {} },
              update: async () => { updateCalled = true; }
            }
          ])
        }
      }
    });
    (globalThis as any).fetch = async (url: string) => {
      if (String(url).includes('/version.json')) fetchedVersion = true;
      return { ok: false };
    };

    try {
      assert.equal(updateCheckerService.state, 'SISTEMA_ATUALIZADO', 'Estado inicial do UpdateChecker deve permanecer SISTEMA_ATUALIZADO');
      const hasUpdate = await updateCheckerService.checkForUpdates();
      assert.equal(updateCalled, true, 'checkForUpdates deve invocar reg.update()');
      assert.equal(fetchedVersion, true, 'checkForUpdates deve consultar /version.json mesmo com reg.waiting presente');
      assert.equal(hasUpdate, true, 'Deve manter fallback positivo quando existe reg.waiting');
    } finally {
      if (origNavDesc) {
        Object.defineProperty(globalThis, 'navigator', origNavDesc);
      }
      (globalThis as any).fetch = origFetch;
      (updateCheckerService as any).currentState = 'SISTEMA_ATUALIZADO';
    }

    const ucSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/services/updateCheckerService.ts'), 'utf8');
    assert.ok(ucSrc.includes('__CAPRI_APPLYING_UPDATE__'), 'UpdateCheckerService deve coordenar flag de recarregamento único');

    const mainSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/main.tsx'), 'utf8');
    assert.ok(mainSrc.includes('__CAPRI_APPLYING_UPDATE__'), 'main.tsx deve evitar duplo reload durante applyUpdateAndActivate');
    assert.ok(mainSrc.includes("postMessage({ type: 'SKIP_WAITING' })"), 'ErrorBoundary deve ativar SW em espera ao recuperar erro de chunk');

    const sidebarSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/Sidebar.tsx'), 'utf8');
    const syncIdx = sidebarSrc.indexOf('const handleManualSync');
    const syncSlice = sidebarSrc.slice(syncIdx, syncIdx + 2600);
    assert.ok(syncSlice.includes('systemSyncService.checkRemoteRevision'), 'Sidebar Sync deve revalidar revisão global');
    assert.ok(syncSlice.includes('flushPendingRegistrosOperacionais'), 'Sidebar Sync deve descarregar outbox operacional');
    assert.ok(syncSlice.includes('MercadoInternoService.flushOutbox'), 'Sidebar Sync deve descarregar outbox de Mercado Interno');
    assert.ok(syncSlice.includes('capri_manual_sync'), 'Sidebar Sync deve despertar listeners ativos');
    assert.ok(syncSlice.includes('pendenciasRestantes'), 'Sidebar Sync não deve exibir falso sucesso se houver pendência na fila offline');
  });
});
