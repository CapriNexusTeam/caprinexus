// src/components/patioLogistica/patioLogisticaService.ts
// Serviço central de sincronização em nuvem (Firestore) para o módulo CapriFlow Pátio & Logística

import { db } from '../../services/firebaseConfig';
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
 * Listener em tempo real para Documentação de Embarque
 */
export function subscribePatioDocumentos(
  onData: (docs: DocumentacaoEmbarque[]) => void,
  onError?: (err: any) => void
): () => void {
  return db.collection(PATIO_COLLECTIONS.DOCUMENTOS).onSnapshot(
    snapshot => {
      const remoteDocs: DocumentacaoEmbarque[] = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as DocumentacaoEmbarque[];

      // Lê documentos locais do LocalStorage para preservar dados criados offline ou pendentes
      let localDocs: DocumentacaoEmbarque[] = [];
      try {
        const raw = localStorage.getItem(STORAGE_PATIO_KEYS.DOCUMENTACAO);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) localDocs = parsed;
        }
      } catch (_) {}

      // Mapeamento e união inteligente dos documentos (Remote + Local)
      const mapDocs = new Map<string, DocumentacaoEmbarque>();
      for (const r of remoteDocs) {
        if (r && r.id) mapDocs.set(r.id, r);
      }

      const pendentesUpload: DocumentacaoEmbarque[] = [];
      for (const l of localDocs) {
        if (!l || !l.id) continue;
        const r = mapDocs.get(l.id);
        if (!r) {
          // Documento que existe apenas localmente: preserva e agenda sincronização para o Firestore
          mapDocs.set(l.id, l);
          pendentesUpload.push(l);
        } else {
          // Ambos existem: compara timestamp de atualização
          const tLocal = l.atualizadoEm ? new Date(l.atualizadoEm).getTime() : (l.criadoEm ? new Date(l.criadoEm).getTime() : 0);
          const tRemote = r.atualizadoEm ? new Date(r.atualizadoEm).getTime() : (r.criadoEm ? new Date(r.criadoEm).getTime() : 0);
          if (tLocal > tRemote) {
            mapDocs.set(l.id, l);
            pendentesUpload.push(l);
          }
        }
      }

      const combinedDocs = Array.from(mapDocs.values());

      if (combinedDocs.length > 0) {
        onData(combinedDocs);
        try {
          localStorage.setItem(STORAGE_PATIO_KEYS.DOCUMENTACAO, JSON.stringify(combinedDocs));
        } catch (_) {}
      } else {
        migrarDocumentosLocaisSeNecessario(onData);
      }

      // Sincroniza pendências locais com o Firestore automaticamente
      if (pendentesUpload.length > 0) {
        sincronizarPendenciasLocaisParaNuvem(pendentesUpload).catch(err => {
          console.warn('[PatioService] Erro ao sincronizar pendências com a nuvem:', err);
        });
      }
    },
    err => {
      console.warn('[PatioService] Erro ao sincronizar documentos do Firestore:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Listener em tempo real para Fila de Veículos no Pátio
 */
export function subscribePatioVeiculos(
  onData: (veiculos: VeiculoPatio[]) => void,
  onError?: (err: any) => void
): () => void {
  return db.collection(PATIO_COLLECTIONS.VEICULOS).onSnapshot(
    snapshot => {
      const remoteVeiculos: VeiculoPatio[] = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as VeiculoPatio[];

      // Ordena os veículos: mais recente sempre no topo
      remoteVeiculos.sort((a, b) => {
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

      if (remoteVeiculos.length > 0) {
        onData(remoteVeiculos);
        try {
          localStorage.setItem(STORAGE_PATIO_KEYS.VEICULOS, JSON.stringify(remoteVeiculos));
        } catch (_) {}
      } else {
        migrarVeiculosLocaisSeNecessario(onData);
      }
    },
    err => {
      console.warn('[PatioService] Erro ao sincronizar veículos do Firestore:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Listener em tempo real para Checklists de Acesso
 */
export function subscribePatioChecklists(
  onData: (checklists: RegistroChecklistAcesso[]) => void,
  onError?: (err: any) => void
): () => void {
  return db.collection(PATIO_COLLECTIONS.CHECKLISTS).onSnapshot(
    snapshot => {
      const remoteChecklists: RegistroChecklistAcesso[] = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as RegistroChecklistAcesso[];

      if (remoteChecklists.length > 0) {
        onData(remoteChecklists);
        try {
          localStorage.setItem(STORAGE_PATIO_KEYS.CHECKLISTS, JSON.stringify(remoteChecklists));
        } catch (_) {}
      }
    },
    err => {
      console.warn('[PatioService] Erro ao sincronizar checklists do Firestore:', err);
      if (onError) onError(err);
    }
  );
}

/**
 * Listener em tempo real para Histórico de Motoristas
 */
export function subscribePatioMotoristas(
  onData: (motoristas: CadastroMotoristaHistorico[]) => void,
  onError?: (err: any) => void
): () => void {
  return db.collection(PATIO_COLLECTIONS.MOTORISTAS).onSnapshot(
    snapshot => {
      const remoteMotoristas: CadastroMotoristaHistorico[] = snapshot.docs.map(doc => ({
        ...doc.data()
      })) as CadastroMotoristaHistorico[];

      if (remoteMotoristas.length > 0) {
        onData(remoteMotoristas);
        try {
          localStorage.setItem(STORAGE_PATIO_KEYS.MOTORISTAS, JSON.stringify(remoteMotoristas));
        } catch (_) {}
      } else {
        migrarMotoristasLocaisSeNecessario(onData);
      }
    },
    err => {
      console.warn('[PatioService] Erro ao sincronizar motoristas do Firestore:', err);
      if (onError) onError(err);
    }
  );
}

// -------------------------------------------------------------
// Gravação e Exclusão no Firestore (Cloud Sync)
// -------------------------------------------------------------

export async function salvarDocumentoFirestore(doc: DocumentacaoEmbarque): Promise<void> {
  const docParaSalvar: DocumentacaoEmbarque = {
    ...doc,
    atualizadoEm: new Date().toISOString()
  };

  let clean = sanitizeFirestoreDoc(docParaSalvar);
  // Verificação de segurança: Firestore rejeita documentos > 1MB (1.048.576 bytes)
  try {
    const jsonStr = JSON.stringify(clean);
    if (jsonStr.length > 920_000 && clean.photos && Array.isArray(clean.photos) && clean.photos.length > 0) {
      console.warn('[PatioService] Payload próximo ao limite do Firestore (>920KB). Ajustando fotos para segurança de sincronização.');
      const fotosSeguras = clean.photos.slice(-10);
      clean = sanitizeFirestoreDoc({
        ...docParaSalvar,
        photos: fotosSeguras
      });
    }
  } catch (_) {}

  await db.collection(PATIO_COLLECTIONS.DOCUMENTOS).doc(doc.id).set(clean, { merge: true });
}

export async function excluirDocumentoFirestore(id: string): Promise<void> {
  await db.collection(PATIO_COLLECTIONS.DOCUMENTOS).doc(id).delete();
}

export async function salvarVeiculoFirestore(veiculo: VeiculoPatio): Promise<void> {
  const clean = sanitizeFirestoreDoc({
    ...veiculo,
    atualizadoEm: new Date().toISOString()
  });
  await db.collection(PATIO_COLLECTIONS.VEICULOS).doc(veiculo.id).set(clean, { merge: true });
}

export async function excluirVeiculoFirestore(id: string): Promise<void> {
  await db.collection(PATIO_COLLECTIONS.VEICULOS).doc(id).delete();
}

export async function salvarChecklistFirestore(checklist: RegistroChecklistAcesso): Promise<void> {
  const checklistParaSalvar = {
    ...checklist,
    atualizadoEm: new Date().toISOString()
  };

  let clean = sanitizeFirestoreDoc(checklistParaSalvar);

  // Proteção de segurança: Firestore rejeita documentos > 1MB (1.048.576 bytes)
  try {
    const jsonStr = JSON.stringify(clean);
    if (jsonStr.length > 880_000 && clean.fotos && Array.isArray(clean.fotos) && clean.fotos.length > 0) {
      console.warn('[PatioService] Payload do checklist próximo ao limite do Firestore (>880KB). Mantendo fotos mais recentes.');
      const fotosSeguras = clean.fotos.slice(-8);
      clean = sanitizeFirestoreDoc({
        ...checklistParaSalvar,
        fotos: fotosSeguras
      });
    }
  } catch (_) {}

  await db.collection(PATIO_COLLECTIONS.CHECKLISTS).doc(checklist.id).set(clean, { merge: true });
}

export async function salvarMotoristaFirestore(motorista: CadastroMotoristaHistorico): Promise<void> {
  // Gera ID seguro baseado na placa
  const docId = (motorista.placa || `mot_${Date.now()}`).toUpperCase().replace(/[^A-Z0-9]/g, '_');
  const clean = sanitizeFirestoreDoc({
    ...motorista,
    atualizadoEm: new Date().toISOString()
  });
  await db.collection(PATIO_COLLECTIONS.MOTORISTAS).doc(docId).set(clean, { merge: true });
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
        onData(docs);
        await sincronizarPendenciasLocaisParaNuvem(docs);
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
