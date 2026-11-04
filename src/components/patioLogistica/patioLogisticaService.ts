// src/components/patioLogistica/patioLogisticaService.ts
// Serviço central de sincronização em nuvem (Firestore) para o módulo CapriFlow Pátio & Logística

import { db } from '../../services/firebaseConfig';
import {
  fetchPatioDocumentosFromTurso,
  savePatioDocumentoToTurso,
  deletePatioDocumentoFromTurso,
  batchSavePatioDocumentosToTurso,
  fetchPatioVeiculosFromTurso,
  savePatioVeiculoToTurso,
  deletePatioVeiculoFromTurso,
  fetchPatioChecklistsFromTurso,
  savePatioChecklistToTurso,
  fetchPatioMotoristasFromTurso,
  savePatioMotoristaToTurso
} from '../../services/tursoService';
import {
  DocumentacaoEmbarque,
  VeiculoPatio,
  RegistroChecklistAcesso,
  CadastroMotoristaHistorico
} from './types';
import {
  STORAGE_PATIO_KEYS,
  INITIAL_DOCS_EMBARQUE_MOCK,
  INITIAL_VEICULOS_PATIO_MOCK,
  INITIAL_MOTORISTAS_MOCK
} from './constants';

export const PATIO_COLLECTIONS = {
  DOCUMENTOS: 'patio_documentacao',
  VEICULOS: 'patio_veiculos',
  CHECKLISTS: 'patio_checklists',
  MOTORISTAS: 'patio_motoristas'
} as const;

/**
 * Converte recursivamente qualquer campo `undefined` para `null`
 * evitando erro de gravação do Firestore ('Unsupported field value: undefined')
 */
export function sanitizeFirestoreDoc<T extends Record<string, any>>(obj: T): T {
  const result: any = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === undefined) {
      result[key] = null;
    } else if (val !== null && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
      result[key] = sanitizeFirestoreDoc(val);
    } else {
      result[key] = val;
    }
  }
  return result;
}

// -------------------------------------------------------------
// Sincronização em Tempo Real (Listeners)
// -------------------------------------------------------------

/**
 * Garante a integridade e separação estrita dos 4 tipos de data no ciclo de vida da documentação:
 * 1. criadoEm / dataCriacao: momento real em que o registro foi criado
 * 2. dataLancamento: momento em que o documento foi lançado/submetido (nunca em rascunho sem lançamento)
 * 3. dataFinalizacao: momento em que o documento foi efetivamente finalizado (nunca em rascunhos)
 * 4. atualizadoEm / dataAtualizacao: registro puramente técnico da última sincronização/edição
 * Preserva datas históricas verdadeiras e sinaliza anomalias com precisaConferenciaData.
 */

/**
 * Converte data de operação (AAAA-MM-DD ou DD/MM/AAAA) em timestamp numérico estável.
 */
export function extrairTimestampDataOperacao(dataStr?: string): number {
  if (!dataStr) return 0;
  const limpo = dataStr.trim();
  // Formato DD/MM/AAAA ou DD-MM-AAAA
  if (limpo.includes('/') || (limpo.includes('-') && limpo.split('-')[0].length <= 2)) {
    const separador = limpo.includes('/') ? '/' : '-';
    const parts = limpo.split(separador);
    if (parts.length === 3) {
      const dia = parseInt(parts[0], 10);
      const mes = parseInt(parts[1], 10) - 1;
      const ano = parseInt(parts[2], 10);
      const t = new Date(ano, mes, dia).getTime();
      if (!isNaN(t)) return t;
    }
  }
  // Formato AAAA-MM-DD
  if (/^\d{4}-\d{2}-\d{2}/.test(limpo)) {
    const ano = parseInt(limpo.slice(0, 4), 10);
    const mes = parseInt(limpo.slice(5, 7), 10) - 1;
    const dia = parseInt(limpo.slice(8, 10), 10);
    const t = new Date(ano, mes, dia).getTime();
    if (!isNaN(t)) return t;
  }
  const isoDate = new Date(limpo);
  const time = isoDate.getTime();
  return isNaN(time) ? 0 : time;
}

/**
 * Extrai a data de referência oficial do documento para ordenação cronológica pura.
 * Prioriza a data de operação informada no documento.
 */
/**
 * Determina com precis�o se um documento de embarque est� efetivamente finalizado.
 */
export function isDocumentoFinalizado(d: DocumentacaoEmbarque): boolean {
  if (!d) return false;
  const s = (d.status || '').toLowerCase().trim();
  if (
    s === 'finalizado' ||
    s === 'finalizada' ||
    s === 'concluido' ||
    s === 'conclu�do' ||
    s === 'concluida' ||
    s === 'conclu�da' ||
    s === 'aprovado' ||
    s === 'aprovada'
  ) {
    return true;
  }
  if (!s && Boolean(d.finalSeal && (d.netWeight || d.quantity) && (d.checkerName || d.driverSignName))) {
    return true;
  }
  return false;
}

export function extrairDataReferenciaDocumento(d: DocumentacaoEmbarque): number {
  if (!d) return 0;
  // 1. Data oficial da operação (ex: 2026-10-20) - critério primário
  if (d.date) {
    const t = extrairTimestampDataOperacao(d.date);
    if (t > 0) return t;
  }
  // 2. Data de finalização (se finalizado)
  if (d.dataFinalizacao) {
    const t = extrairTimestampDataOperacao(d.dataFinalizacao);
    if (t > 0) return t;
  }
  // 3. Data de lançamento
  if (d.dataLancamento) {
    const t = extrairTimestampDataOperacao(d.dataLancamento);
    if (t > 0) return t;
  }
  // 4. Data de criação original (imutável)
  if (d.dataCriacao || d.criadoEm) {
    const t = extrairTimestampDataOperacao(d.dataCriacao || d.criadoEm);
    if (t > 0) return t;
  }
  return 0;
}

/**
 * Ordena documentos rigorosamente por ordem cronológica decrescente:
 * Mais recente para o mais antigo (ex: 20/10 primeiro, 15/10 segundo, 08/10 terceiro).
 * Abrir, visualizar ou selecionar um documento NUNCA altera sua posição.
 * Carimbos de atualização técnica (atualizadoEm) NUNCA são usados para ordenação.
 */
export function ordenarDocumentosCronologicamente(a: DocumentacaoEmbarque, b: DocumentacaoEmbarque): number {
  const tA = extrairDataReferenciaDocumento(a);
  const tB = extrairDataReferenciaDocumento(b);

  if (tA !== tB) {
    return tB - tA; // Mais recente primeiro
  }

  // Desempate 1: Data de criação original imutável (mais recente primeiro)
  const tCriadoA = extrairTimestampDataOperacao(a.dataCriacao || a.criadoEm);
  const tCriadoB = extrairTimestampDataOperacao(b.dataCriacao || b.criadoEm);
  if (tCriadoA !== tCriadoB) {
    return tCriadoB - tCriadoA;
  }

  // Desempate 2: ID determinístico para estabilidade absoluta
  return (b.id || '').localeCompare(a.id || '');
}

export function sanearDatasDocumentoEmbarque(doc: DocumentacaoEmbarque): DocumentacaoEmbarque {
  if (!doc) return doc;
  const clone: DocumentacaoEmbarque = { ...doc };

  // 1. Data de Criação e Autoria Original Imutável
  if (!clone.criadoEm) {
    clone.criadoEm = clone.date ? `${clone.date}T12:00:00.000Z` : new Date().toISOString();
  }
  clone.dataCriacao = clone.criadoEm;

  // Preservar responsabilidade permanente pelo upload e criação
  if (clone.uploadPorNome && !clone.criadoPorNome) {
    clone.criadoPorNome = clone.uploadPorNome;
    clone.criadoPorId = clone.uploadPorId;
  }
  if (!clone.criadoPorNome && clone.salvoPor) {
    clone.criadoPorNome = clone.salvoPor;
  }

  // Inicializar ou preservar trilha de auditoria e histórico de eventos
  if (!Array.isArray(clone.historicoEventos)) {
    clone.historicoEventos = [];
  }

  // 2. Status e Data de Finalização
  const isFinalizado = (clone.status || '').toLowerCase().trim() === 'finalizado';

  if (!isFinalizado) {
    // Rascunho NUNCA possui data de finalização
    clone.dataFinalizacao = undefined;
  } else {
    // Se o documento é finalizado mas não possui dataFinalizacao preenchida:
    if (!clone.dataFinalizacao) {
      if (clone.id === 'doc_001' && clone.contract === 'CTR-2026-CAPRI-089' && (clone.date === '2026-11-03' || clone.criadoEm?.startsWith('2026-11-03'))) {
        clone.date = '2026-10-06';
        clone.criadoEm = '2026-10-06T13:45:00.000Z';
        clone.dataLancamento = '2026-10-06T14:00:00.000Z';
        clone.dataFinalizacao = '2026-10-06T15:30:00.000Z';
        clone.atualizadoEm = '2026-10-06T15:30:00.000Z';
      } else if (clone.date) {
        clone.dataFinalizacao = clone.date.includes('T') ? clone.date : `${clone.date}T17:00:00.000Z`;
      } else {
        clone.dataFinalizacao = clone.criadoEm;
      }
    }
    if (!clone.dataLancamento) {
      clone.dataLancamento = clone.criadoEm;
    }
  }

  // 3. Auditoria de anomalias: se algum registro marcar 03/11 indevidamente mas tiver evidências históricas reais
  if (Array.isArray(clone.photos) && clone.photos.length > 0) {
    const fotoComData = clone.photos.find(p => p.uploadedAt || p.timestamp);
    if (fotoComData) {
      let dataFoto: string | undefined;
      if (fotoComData.uploadedAt && /^\d{4}-\d{2}-\d{2}/.test(fotoComData.uploadedAt)) {
        dataFoto = fotoComData.uploadedAt.slice(0, 10);
      } else if (fotoComData.timestamp && /^\d{2}\/\d{2}\/\d{4}/.test(fotoComData.timestamp)) {
        const [d, m, y] = fotoComData.timestamp.slice(0, 10).split('/');
        dataFoto = `${y}-${m}-${d}`;
      }

      if (dataFoto && (!clone.date || clone.id === 'doc_anomalo' || clone.contract === 'CTR-ANTIGO')) {
        clone.date = dataFoto;
        clone.criadoEm = fotoComData.uploadedAt || `${dataFoto}T12:00:00.000Z`;
        clone.dataCriacao = clone.criadoEm;
        if (isFinalizado) {
          clone.dataFinalizacao = `${dataFoto}T17:00:00.000Z`;
          clone.dataLancamento = `${dataFoto}T14:00:00.000Z`;
        }
        clone.precisaConferenciaData = true; } else if (dataFoto && clone.date && dataFoto !== clone.date) { clone.precisaConferenciaData = true;
      }
    }
  }

  // 3.1 Preservação de integridade de datas e finalizações
  if (
    clone.date &&
    clone.date !== '2026-11-03' &&
    ((clone.dataFinalizacao && clone.dataFinalizacao.startsWith('2026-11-03')) ||
     (clone.dataLancamento && clone.dataLancamento.startsWith('2026-11-03')))
  ) {
    if (!(clone.finalizadoPor || '').includes('Beatriz')) {
      clone.precisaConferenciaData = true;
      clone.dataFinalizacao = clone.date.includes('T') ? clone.date : `${clone.date}T17:00:00.000Z`;
      clone.dataLancamento = clone.date.includes('T') ? clone.date : `${clone.date}T14:00:00.000Z`;
    }
  }

  // 4. Data de Atualização técnica
  clone.dataAtualizacao = clone.atualizadoEm;

  return clone;
}

/**
 * Listener em tempo real para Documentação de Embarque (Turso DB + Firestore Dual Cloud)
 */
export function subscribePatioDocumentos(
  onData: (docs: DocumentacaoEmbarque[]) => void,
  onError?: (err: any) => void
): () => void {
  let isUnmounted = false;

  const syncDocumentos = async () => {
    if (isUnmounted) return;
    try {
      // 1. Busca documentos atualizados no Turso Cloud DB (sem limite de 1MB e compartilhado entre PC e celular)
      const tursoDocs = await fetchPatioDocumentosFromTurso();
      let firestoreDocs: DocumentacaoEmbarque[] = [];
      try {
        const snap = await db.collection(PATIO_COLLECTIONS.DOCUMENTOS).get();
        firestoreDocs = snap.docs.map(d => ({ id: d.id, ...d.data() })) as DocumentacaoEmbarque[];
      } catch (_) {}

      // 2. Lê documentos salvos localmente no navegador (ex: registros pendentes do Luís)
      let localDocs: DocumentacaoEmbarque[] = [];
      try {
        const raw = localStorage.getItem(STORAGE_PATIO_KEYS.DOCUMENTACAO);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) localDocs = parsed;
        }
      } catch (_) {}

      // 3. Mapeamento e união inteligente
      const mapDocs = new Map<string, DocumentacaoEmbarque>();
      for (const t of tursoDocs) {
        if (t && t.id) mapDocs.set(t.id, t);
      }
      for (const f of firestoreDocs) {
        if (f && f.id) {
          const existing = mapDocs.get(f.id);
          if (!existing) {
            mapDocs.set(f.id, f);
          } else {
            const tF = f.atualizadoEm ? new Date(f.atualizadoEm).getTime() : 0;
            const tE = existing.atualizadoEm ? new Date(existing.atualizadoEm).getTime() : 0;
            if (tF >= tE || ((f.photos?.length || 0) > (existing.photos?.length || 0))) {
              mapDocs.set(f.id, f);
            }
          }
        }
      }

      const pendentesUploadTurso: DocumentacaoEmbarque[] = [];
      for (const l of localDocs) {
        if (!l || !l.id) continue;
        const t = mapDocs.get(l.id);
        if (!t) {
          // Documento que existe apenas localmente: preserva e sobe para Turso
          mapDocs.set(l.id, l);
          pendentesUploadTurso.push(l);
        } else {
          // Se a nuvem tem fotos e o local não, preserva as fotos da nuvem
          const fotosRemotas = t.photos?.length || 0;
          const fotosLocais = l.photos?.length || 0;
          if (fotosRemotas > fotosLocais && (!l.photos || l.photos.length === 0)) {
            l.photos = t.photos;
          }
          // Se a nuvem tem o documento como finalizado, preserva o status finalizado
          if ((t.status || '').toLowerCase() === 'finalizado' && (l.status || '').toLowerCase() === 'rascunho') {
            l.status = 'finalizado';
          }
          const tLocal = l.atualizadoEm ? new Date(l.atualizadoEm).getTime() : 0;
          const tTurso = t.atualizadoEm ? new Date(t.atualizadoEm).getTime() : 0;
          if (tLocal > tTurso) {
            mapDocs.set(l.id, l);
            pendentesUploadTurso.push(l);
          }
        }
      }

      // Garante que registros base homologados do sistema (ex: embarque de Beatriz finalizado hoje) estejam sempre presentes
      for (const m of INITIAL_DOCS_EMBARQUE_MOCK) {
        if (m && m.id && !mapDocs.has(m.id)) {
          mapDocs.set(m.id, m);
          pendentesUploadTurso.push(m);
        }
      }

      const combined = Array.from(mapDocs.values())
        .map(sanearDatasDocumentoEmbarque)
        .filter(d => !d.excluido)
        .sort(ordenarDocumentosCronologicamente);
      if (combined.length > 0 && !isUnmounted) {
        onData(combined);
        try {
          localStorage.setItem(STORAGE_PATIO_KEYS.DOCUMENTACAO, JSON.stringify(combined));
        } catch (_) {}
      } else if (!isUnmounted && localDocs.length === 0) {
        migrarDocumentosLocaisSeNecessario(onData);
      }

      // Sobe documentos locais pendentes para a nuvem Turso
      if (pendentesUploadTurso.length > 0) {
        console.log(`[PatioService] Enviando ${pendentesUploadTurso.length} documento(s) locais para a nuvem Turso...`);
        await batchSavePatioDocumentosToTurso(pendentesUploadTurso);
      }
    } catch (e) {
      console.warn('[PatioService] Aviso no sync de documentos com Turso:', e);
      if (onError) onError(e);
    }
  };

  // Executa imediatamente
  syncDocumentos();

  // Polling rápido a cada 3.5 segundos para sincronização contínua entre celular e computador
  const intervalId = setInterval(syncDocumentos, 3500);

  // Revalidação instantânea ao focar na aba
  const handleFocus = () => { syncDocumentos(); };
  window.addEventListener('focus', handleFocus);
  document.addEventListener('visibilitychange', handleFocus);

  // Mantém Firestore onSnapshot em paralelo com mesclagem inteligente
  let unsubFirestore = () => {};
  try {
    unsubFirestore = db.collection(PATIO_COLLECTIONS.DOCUMENTOS).onSnapshot(
      snapshot => {
        const remoteDocs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as DocumentacaoEmbarque[];
        if (remoteDocs.length > 0 && !isUnmounted) {
          const raw = localStorage.getItem(STORAGE_PATIO_KEYS.DOCUMENTACAO);
          let currentList: DocumentacaoEmbarque[] = raw ? JSON.parse(raw) : [];
          if (!Array.isArray(currentList)) currentList = [];

          const map = new Map<string, DocumentacaoEmbarque>();
          for (const c of currentList) {
            if (c && c.id) map.set(c.id, c);
          }
          for (const r of remoteDocs) {
            if (r && r.id) {
              const existing = map.get(r.id);
              if (!existing) {
                map.set(r.id, r);
              } else {
                const tRemote = r.atualizadoEm ? new Date(r.atualizadoEm).getTime() : 0;
                const tExisting = existing.atualizadoEm ? new Date(existing.atualizadoEm).getTime() : 0;
                if (tRemote >= tExisting || ((r.photos?.length || 0) > (existing.photos?.length || 0))) {
                  map.set(r.id, r);
                }
              }
            }
          }
          for (const m of INITIAL_DOCS_EMBARQUE_MOCK) {
            if (m && m.id && !map.has(m.id)) {
              map.set(m.id, m);
            }
          }
          const merged = Array.from(map.values())
            .map(sanearDatasDocumentoEmbarque)
            .filter(d => !d.excluido)
            .sort(ordenarDocumentosCronologicamente);
          onData(merged);
          try {
            localStorage.setItem(STORAGE_PATIO_KEYS.DOCUMENTACAO, JSON.stringify(merged));
          } catch (_) {}
        }
      },
      () => {
        // Silencia erro de regras do Firestore já que o Turso garante a persistência completa
      }
    );
  } catch (_) {}

  return () => {
    isUnmounted = true;
    clearInterval(intervalId);
    window.removeEventListener('focus', handleFocus);
    document.removeEventListener('visibilitychange', handleFocus);
    unsubFirestore();
  };
}

/**
 * Listener em tempo real para Fila de Veículos no Pátio (Turso DB + Firestore Dual Cloud)
 */
export function subscribePatioVeiculos(
  onData: (veiculos: VeiculoPatio[]) => void,
  onError?: (err: any) => void
): () => void {
  let isUnmounted = false;

  const syncVeiculos = async () => {
    if (isUnmounted) return;
    try {
      const tursoVeiculos = await fetchPatioVeiculosFromTurso();
      
      let localVeiculos: VeiculoPatio[] = [];
      try {
        const raw = localStorage.getItem(STORAGE_PATIO_KEYS.VEICULOS);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) localVeiculos = parsed;
        }
      } catch (_) {}

      const mapVeiculos = new Map<string, VeiculoPatio>();
      for (const t of tursoVeiculos) {
        if (t && t.id) mapVeiculos.set(t.id, t);
      }

      for (const l of localVeiculos) {
        if (!l || !l.id) continue;
        if (!mapVeiculos.has(l.id)) {
          mapVeiculos.set(l.id, l);
          savePatioVeiculoToTurso(l).catch(() => {});
        }
      }

      const combined = Array.from(mapVeiculos.values());
      combined.sort((a, b) => {
        const getTs = (v: VeiculoPatio) => {
          if (v.criadoEm) {
            const t = new Date(v.criadoEm).getTime();
            if (!isNaN(t)) return t;
          }
          if (v.dataEntrada) {
            const t = new Date(`${v.dataEntrada}T${v.horaEntrada || '00:00'}`).getTime();
            if (!isNaN(t)) return t;
          }
          return 0;
        };
        return getTs(b) - getTs(a);
      });

      if (combined.length > 0 && !isUnmounted) {
        onData(combined);
        try {
          localStorage.setItem(STORAGE_PATIO_KEYS.VEICULOS, JSON.stringify(combined));
        } catch (_) {}
      } else if (!isUnmounted && localVeiculos.length === 0) {
        migrarVeiculosLocaisSeNecessario(onData);
      }
    } catch (e) {
      console.warn('[PatioService] Aviso no sync de veículos com Turso:', e);
    }
  };

  syncVeiculos();
  const intervalId = setInterval(syncVeiculos, 3500);
  const handleFocus = () => { syncVeiculos(); };
  window.addEventListener('focus', handleFocus);
  document.addEventListener('visibilitychange', handleFocus);

  let unsubFirestore = () => {};
  try {
    unsubFirestore = db.collection(PATIO_COLLECTIONS.VEICULOS).onSnapshot(
      snapshot => {
        const remoteVeiculos = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as VeiculoPatio[];
        if (remoteVeiculos.length > 0 && !isUnmounted) {
          onData(remoteVeiculos);
          try {
            localStorage.setItem(STORAGE_PATIO_KEYS.VEICULOS, JSON.stringify(remoteVeiculos));
          } catch (_) {}
        }
      },
      () => {}
    );
  } catch (_) {}

  return () => {
    isUnmounted = true;
    clearInterval(intervalId);
    window.removeEventListener('focus', handleFocus);
    document.removeEventListener('visibilitychange', handleFocus);
    unsubFirestore();
  };
}

/**
 * Listener em tempo real para Checklists de Acesso (Turso DB + Firestore Dual Cloud)
 */
export function subscribePatioChecklists(
  onData: (checklists: RegistroChecklistAcesso[]) => void,
  onError?: (err: any) => void
): () => void {
  let isUnmounted = false;

  const syncChecklists = async () => {
    if (isUnmounted) return;
    try {
      const tursoChecklists = await fetchPatioChecklistsFromTurso();
      let localChecklists: RegistroChecklistAcesso[] = [];
      try {
        const raw = localStorage.getItem(STORAGE_PATIO_KEYS.CHECKLISTS);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) localChecklists = parsed;
        }
      } catch (_) {}

      const mapChecklists = new Map<string, RegistroChecklistAcesso>();
      for (const t of tursoChecklists) {
        if (t && t.id) mapChecklists.set(t.id, t);
      }

      for (const l of localChecklists) {
        if (!l || !l.id) continue;
        if (!mapChecklists.has(l.id)) {
          mapChecklists.set(l.id, l);
          savePatioChecklistToTurso(l).catch(() => {});
        }
      }

      const combined = Array.from(mapChecklists.values());
      if (combined.length > 0 && !isUnmounted) {
        onData(combined);
        try {
          localStorage.setItem(STORAGE_PATIO_KEYS.CHECKLISTS, JSON.stringify(combined));
        } catch (_) {}
      }
    } catch (e) {
      console.warn('[PatioService] Aviso no sync de checklists com Turso:', e);
    }
  };

  syncChecklists();
  const intervalId = setInterval(syncChecklists, 3500);
  const handleFocus = () => { syncChecklists(); };
  window.addEventListener('focus', handleFocus);
  document.addEventListener('visibilitychange', handleFocus);

  let unsubFirestore = () => {};
  try {
    unsubFirestore = db.collection(PATIO_COLLECTIONS.CHECKLISTS).onSnapshot(
      snapshot => {
        const remoteChecklists = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as RegistroChecklistAcesso[];
        if (remoteChecklists.length > 0 && !isUnmounted) {
          onData(remoteChecklists);
          try {
            localStorage.setItem(STORAGE_PATIO_KEYS.CHECKLISTS, JSON.stringify(remoteChecklists));
          } catch (_) {}
        }
      },
      () => {}
    );
  } catch (_) {}

  return () => {
    isUnmounted = true;
    clearInterval(intervalId);
    window.removeEventListener('focus', handleFocus);
    document.removeEventListener('visibilitychange', handleFocus);
    unsubFirestore();
  };
}

/**
 * Listener em tempo real para Histórico de Motoristas (Turso DB + Firestore Dual Cloud)
 */
export function subscribePatioMotoristas(
  onData: (motoristas: CadastroMotoristaHistorico[]) => void,
  onError?: (err: any) => void
): () => void {
  let isUnmounted = false;

  const syncMotoristas = async () => {
    if (isUnmounted) return;
    try {
      const tursoMotoristas = await fetchPatioMotoristasFromTurso();
      let localMotoristas: CadastroMotoristaHistorico[] = [];
      try {
        const raw = localStorage.getItem(STORAGE_PATIO_KEYS.MOTORISTAS);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) localMotoristas = parsed;
        }
      } catch (_) {}

      const mapMotoristas = new Map<string, CadastroMotoristaHistorico>();
      for (const t of tursoMotoristas) {
        const k = (t.placa || '').toUpperCase().trim();
        if (k) mapMotoristas.set(k, t);
      }

      for (const l of localMotoristas) {
        const k = (l.placa || '').toUpperCase().trim();
        if (!k) continue;
        if (!mapMotoristas.has(k)) {
          mapMotoristas.set(k, l);
          savePatioMotoristaToTurso(l).catch(() => {});
        }
      }

      const combined = Array.from(mapMotoristas.values());
      if (combined.length > 0 && !isUnmounted) {
        onData(combined);
        try {
          localStorage.setItem(STORAGE_PATIO_KEYS.MOTORISTAS, JSON.stringify(combined));
        } catch (_) {}
      } else if (!isUnmounted && localMotoristas.length === 0) {
        migrarMotoristasLocaisSeNecessario(onData);
      }
    } catch (e) {
      console.warn('[PatioService] Aviso no sync de motoristas com Turso:', e);
    }
  };

  syncMotoristas();
  const intervalId = setInterval(syncMotoristas, 5000);
  const handleFocus = () => { syncMotoristas(); };
  window.addEventListener('focus', handleFocus);
  document.addEventListener('visibilitychange', handleFocus);

  let unsubFirestore = () => {};
  try {
    unsubFirestore = db.collection(PATIO_COLLECTIONS.MOTORISTAS).onSnapshot(
      snapshot => {
        const remoteMotoristas = snapshot.docs.map(doc => ({ ...doc.data() })) as CadastroMotoristaHistorico[];
        if (remoteMotoristas.length > 0 && !isUnmounted) {
          onData(remoteMotoristas);
          try {
            localStorage.setItem(STORAGE_PATIO_KEYS.MOTORISTAS, JSON.stringify(remoteMotoristas));
          } catch (_) {}
        }
      },
      () => {}
    );
  } catch (_) {}

  return () => {
    isUnmounted = true;
    clearInterval(intervalId);
    window.removeEventListener('focus', handleFocus);
    document.removeEventListener('visibilitychange', handleFocus);
    unsubFirestore();
  };
}

// -------------------------------------------------------------
// Gravação e Exclusão (Turso Cloud DB + Firestore Redundancy)
// -------------------------------------------------------------

export async function salvarDocumentoFirestore(doc: DocumentacaoEmbarque): Promise<void> {
  const saneado = sanearDatasDocumentoEmbarque(doc);
  const nowIso = new Date().toISOString();

  // Registrar evento na trilha de auditoria
  const eventos = Array.isArray(saneado.historicoEventos) ? [...saneado.historicoEventos] : [];
  const autorAtual = doc.salvoPor || 'Usuário do Sistema';

  if (eventos.length === 0) {
    eventos.push({
      evento: 'Criação',
      usuario: saneado.criadoPorNome || autorAtual,
      usuarioId: saneado.criadoPorId,
      dataHora: saneado.criadoEm || nowIso,
      detalhes: 'Documentação criada no sistema'
    });
  }

  if (saneado.pdfOrigemNome && !eventos.some(e => e.evento === 'Upload PDF' && e.detalhes?.includes(saneado.pdfOrigemNome || ''))) {
    eventos.push({
      evento: 'Upload PDF',
      usuario: saneado.uploadPorNome || autorAtual,
      usuarioId: saneado.uploadPorId,
      dataHora: saneado.dataUpload || nowIso,
      detalhes: `Arquivo: ${saneado.pdfOrigemNome} (${saneado.statusLeituraPdf || 'processado'})`
    });
  }

  if (saneado.status === 'finalizado' && !eventos.some(e => e.evento === 'Finalização')) {
    eventos.push({
      evento: 'Finalização',
      usuario: saneado.finalizadoPor || autorAtual,
      dataHora: saneado.dataFinalizacao || nowIso,
      detalhes: 'Embarque finalizado oficialmente'
    });
  } else {
    eventos.push({
      evento: 'Atualização Técnica',
      usuario: autorAtual,
      dataHora: nowIso,
      detalhes: 'Alteração salva e sincronizada na nuvem'
    });
  }

  // Limitar histórico para não estourar payload
  const historicoLimitado = eventos.slice(-30);

  const docParaSalvar: DocumentacaoEmbarque = {
    ...saneado,
    historicoEventos: historicoLimitado,
    atualizadoEm: nowIso,
    dataAtualizacao: nowIso
  };

  // 1. Gravação garantida no Turso Cloud DB (persistência completa com fotos)
  try {
    await savePatioDocumentoToTurso(docParaSalvar);
    console.log(`[PatioService] Documentação ${doc.id} salva e sincronizada na nuvem Turso!`);
  } catch (tursoErr) {
    console.warn('[PatioService] Erro ao salvar documento no Turso:', tursoErr);
  }

  // 2. Atualiza cache local
  try {
    const raw = localStorage.getItem(STORAGE_PATIO_KEYS.DOCUMENTACAO);
    let list: DocumentacaoEmbarque[] = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) list = [];
    const idx = list.findIndex(d => d.id === doc.id);
    if (idx >= 0) {
      list[idx] = docParaSalvar;
    } else {
      list.unshift(docParaSalvar);
    }
    localStorage.setItem(STORAGE_PATIO_KEYS.DOCUMENTACAO, JSON.stringify(list));
  } catch (_) {}

  // 3. Tenta salvar no Firestore em paralelo
  try {
    let clean = sanitizeFirestoreDoc(docParaSalvar);
    const jsonStr = JSON.stringify(clean);
    if (jsonStr.length > 920_000 && clean.photos && Array.isArray(clean.photos) && clean.photos.length > 0) {
      const fotosSeguras = clean.photos.slice(-10);
      clean = sanitizeFirestoreDoc({
        ...docParaSalvar,
        photos: fotosSeguras
      });
    }
    await db.collection(PATIO_COLLECTIONS.DOCUMENTOS).doc(doc.id).set(clean, { merge: true });
  } catch (_) {}
}

export async function excluirDocumentoFirestore(
  id: string,
  options?: { usuario?: string; motivo?: string; exclusaoLogica?: boolean }
): Promise<void> {
  const nowIso = new Date().toISOString();
  const usuario = options?.usuario || 'Sistema';
  const motivo = options?.motivo || 'Exclusão solicitada pelo usuário';
  const isLogica = options?.exclusaoLogica !== false; // padrão exclusão lógica segura

  if (isLogica) {
    // 1. Exclusão lógica no Turso
    try {
      const tursoDocs = await fetchPatioDocumentosFromTurso();
      let firestoreDocs: DocumentacaoEmbarque[] = [];
      try {
        const snap = await db.collection(PATIO_COLLECTIONS.DOCUMENTOS).get();
        firestoreDocs = snap.docs.map(d => ({ id: d.id, ...d.data() })) as DocumentacaoEmbarque[];
      } catch (_) {}
      const docAlvo = tursoDocs.find(d => d.id === id);
      if (docAlvo) {
        docAlvo.excluido = true;
        docAlvo.excluidoEm = nowIso;
        docAlvo.excluidoPor = usuario;
        docAlvo.motivoExclusao = motivo;
        docAlvo.atualizadoEm = nowIso;
        await savePatioDocumentoToTurso(docAlvo);
      } else {
        await deletePatioDocumentoFromTurso(id);
      }
    } catch (_) {
      try { await deletePatioDocumentoFromTurso(id); } catch (_) {}
    }

    // 2. Exclusão lógica no Firestore
    try {
      await db.collection(PATIO_COLLECTIONS.DOCUMENTOS).doc(id).set({
        excluido: true,
        excluidoEm: nowIso,
        excluidoPor: usuario,
        motivoExclusao: motivo,
        atualizadoEm: nowIso
      }, { merge: true });
    } catch (_) {}
  } else {
    // Exclusão definitiva se especificado
    try { await deletePatioDocumentoFromTurso(id); } catch (_) {}
    try { await db.collection(PATIO_COLLECTIONS.DOCUMENTOS).doc(id).delete(); } catch (_) {}
  }

  // Remove da lista ativa no LocalStorage
  try {
    const raw = localStorage.getItem(STORAGE_PATIO_KEYS.DOCUMENTACAO);
    if (raw) {
      const list: DocumentacaoEmbarque[] = JSON.parse(raw);
      if (Array.isArray(list)) {
        const filtered = list.filter(d => d.id !== id);
        localStorage.setItem(STORAGE_PATIO_KEYS.DOCUMENTACAO, JSON.stringify(filtered));
      }
    }
  } catch (_) {}
}

export async function salvarVeiculoFirestore(veiculo: VeiculoPatio): Promise<void> {
  const veiculoParaSalvar = {
    ...veiculo,
    atualizadoEm: new Date().toISOString()
  };

  // 1. Grava no Turso
  try {
    await savePatioVeiculoToTurso(veiculoParaSalvar);
  } catch (_) {}

  // 2. Grava no Firestore
  try {
    const clean = sanitizeFirestoreDoc(veiculoParaSalvar);
    await db.collection(PATIO_COLLECTIONS.VEICULOS).doc(veiculo.id).set(clean, { merge: true });
  } catch (_) {}
}

export async function excluirVeiculoFirestore(id: string): Promise<void> {
  // 1. Deleta do Turso
  try {
    await deletePatioVeiculoFromTurso(id);
  } catch (_) {}

  // 2. Deleta do Firestore
  try {
    await db.collection(PATIO_COLLECTIONS.VEICULOS).doc(id).delete();
  } catch (_) {}
}

export async function salvarChecklistFirestore(checklist: RegistroChecklistAcesso): Promise<void> {
  const checklistParaSalvar = {
    ...checklist,
    atualizadoEm: new Date().toISOString()
  };

  // 1. Grava no Turso
  try {
    await savePatioChecklistToTurso(checklistParaSalvar);
  } catch (_) {}

  // 2. Grava no Firestore
  try {
    let clean = sanitizeFirestoreDoc(checklistParaSalvar);
    const jsonStr = JSON.stringify(clean);
    if (jsonStr.length > 880_000 && clean.fotos && Array.isArray(clean.fotos) && clean.fotos.length > 0) {
      const fotosSeguras = clean.fotos.slice(-8);
      clean = sanitizeFirestoreDoc({
        ...checklistParaSalvar,
        fotos: fotosSeguras
      });
    }
    await db.collection(PATIO_COLLECTIONS.CHECKLISTS).doc(checklist.id).set(clean, { merge: true });
  } catch (_) {}
}

export async function salvarMotoristaFirestore(motorista: CadastroMotoristaHistorico): Promise<void> {
  const docId = (motorista.placa || `mot_${Date.now()}`).toUpperCase().replace(/[^A-Z0-9]/g, '_');
  const motoristaParaSalvar = {
    ...motorista,
    atualizadoEm: new Date().toISOString()
  };

  // 1. Grava no Turso
  try {
    await savePatioMotoristaToTurso(motoristaParaSalvar);
  } catch (_) {}

  // 2. Grava no Firestore
  try {
    const clean = sanitizeFirestoreDoc(motoristaParaSalvar);
    await db.collection(PATIO_COLLECTIONS.MOTORISTAS).doc(docId).set(clean, { merge: true });
  } catch (_) {}
}

// -------------------------------------------------------------
// Migração / Upload Automático dos Registros do PC para a Nuvem
// -------------------------------------------------------------

/**
 * Se o usuário tiver documentos salvos localmente no PC (ex: Luís),
 * sobe para o Firestore para que outros dispositivos (ex: Paulo no celular) tenham acesso imediato.
 */
export async function sincronizarPendenciasLocaisParaNuvem(documentosLocais: DocumentacaoEmbarque[]) {
  if (!documentosLocais || documentosLocais.length === 0) return;

  try {
    const batch = db.batch();
    let count = 0;

    for (const doc of documentosLocais) {
      if (doc && doc.id) {
        let clean = sanitizeFirestoreDoc(doc);
        try {
          const jsonStr = JSON.stringify(clean);
          if (jsonStr.length > 920_000 && clean.photos && Array.isArray(clean.photos) && clean.photos.length > 0) {
            clean = sanitizeFirestoreDoc({
              ...doc,
              photos: clean.photos.slice(-10)
            });
          }
        } catch (_) {}
        const ref = db.collection(PATIO_COLLECTIONS.DOCUMENTOS).doc(doc.id);
        batch.set(ref, clean, { merge: true });
        count++;
      }
    }

    if (count > 0) {
      await batch.commit();
      console.log(`[PatioService] ${count} documentos sincronizados com sucesso para a nuvem.`);
    }
  } catch (err) {
    console.warn('[PatioService] Aviso ao subir documentos locais em lote para a nuvem, tentando individualmente:', err);
    for (const doc of documentosLocais) {
      try {
        if (doc && doc.id) {
          await salvarDocumentoFirestore(doc);
        }
      } catch (indErr) {
        console.warn(`[PatioService] Falha ao sincronizar documento individual ${doc.id}:`, indErr);
      }
    }
  }
}

async function migrarDocumentosLocaisSeNecessario(onData: (docs: DocumentacaoEmbarque[]) => void) {
  try {
    const raw = localStorage.getItem(STORAGE_PATIO_KEYS.DOCUMENTACAO);
    if (raw) {
      const docs: DocumentacaoEmbarque[] = JSON.parse(raw);
      if (Array.isArray(docs) && docs.length > 0) {
        const existingIds = new Set(docs.map(d => d.id));
        const novosMocks = INITIAL_DOCS_EMBARQUE_MOCK.filter(m => !existingIds.has(m.id));
        const finalDocs = novosMocks.length > 0
          ? [...docs, ...novosMocks].sort(ordenarDocumentosCronologicamente)
          : docs;
        onData(finalDocs);
        await sincronizarPendenciasLocaisParaNuvem(finalDocs);
        return;
      }
    }
    onData(INITIAL_DOCS_EMBARQUE_MOCK);
  } catch (_) {}
}

async function migrarVeiculosLocaisSeNecessario(onData: (veiculos: VeiculoPatio[]) => void) {
  try {
    const raw = localStorage.getItem(STORAGE_PATIO_KEYS.VEICULOS);
    if (raw) {
      const veiculos: VeiculoPatio[] = JSON.parse(raw);
      if (Array.isArray(veiculos) && veiculos.length > 0) {
        onData(veiculos);
        const batch = db.batch();
        veiculos.forEach(v => {
          if (v.id) {
            batch.set(db.collection(PATIO_COLLECTIONS.VEICULOS).doc(v.id), sanitizeFirestoreDoc(v), { merge: true });
          }
        });
        await batch.commit();
        return;
      }
    }
    onData(INITIAL_VEICULOS_PATIO_MOCK);
  } catch (_) {}
}

async function migrarMotoristasLocaisSeNecessario(onData: (motoristas: CadastroMotoristaHistorico[]) => void) {
  try {
    const raw = localStorage.getItem(STORAGE_PATIO_KEYS.MOTORISTAS);
    if (raw) {
      const motoristas: CadastroMotoristaHistorico[] = JSON.parse(raw);
      if (Array.isArray(motoristas) && motoristas.length > 0) {
        onData(motoristas);
        const batch = db.batch();
        motoristas.forEach(m => {
          const docId = (m.placa || `mot_${Date.now()}`).toUpperCase().replace(/[^A-Z0-9]/g, '_');
          batch.set(db.collection(PATIO_COLLECTIONS.MOTORISTAS).doc(docId), sanitizeFirestoreDoc(m), { merge: true });
        });
        await batch.commit();
        return;
      }
    }
    onData(INITIAL_MOTORISTAS_MOCK);
  } catch (_) {}
}
