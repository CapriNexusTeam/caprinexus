import { db } from '../../../services/firebaseConfig';
import { 
  MercadoInternoProcesso, 
  MercadoInternoStageId, 
  MercadoInternoChecklistItem, 
  MercadoInternoDocumento, 
  MercadoInternoStageHistoryItem,
  MercadoInternoDocType
} from './types';
import { 
  DEFAULT_CHECKLIST_LABELS, 
  STORAGE_KEY_PROCESSO_MI, 
  FIRESTORE_COLLECTION_PROCESSO_MI 
} from './constants';

export class MercadoInternoService {
  /**
   * Carrega os processos persistidos no LocalStorage (cache offline resiliente)
   */
  static loadLocalProcessos(): MercadoInternoProcesso[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_PROCESSO_MI);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) {}
    return [];
  }

  /**
   * Salva os processos no LocalStorage e dispara evento de sincronização entre abas
   */
  static saveLocalProcessos(processos: MercadoInternoProcesso[]): void {
    try {
      localStorage.setItem(STORAGE_KEY_PROCESSO_MI, JSON.stringify(processos));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('capri_mercado_interno_updated', { detail: processos }));
      }
    } catch (_) {}
  }

  /**
   * Cria o template inicial dos 15 itens de checklist padrão para um novo processo (Requisito 15)
   */
  static generateDefaultChecklist(): MercadoInternoChecklistItem[] {
    const now = new Date().toISOString();
    return DEFAULT_CHECKLIST_LABELS.map((label, index) => ({
      id: `chk_${Date.now()}_${index}_${Math.random().toString(36).substring(2, 7)}`,
      label,
      isDefault: true,
      isCompleted: false,
      sortOrder: index + 1,
      createdAt: now
    }));
  }

  /**
   * Salva um processo no Firestore e no cache local
   */
  static async persistProcesso(processo: MercadoInternoProcesso): Promise<void> {
    // 1. Atualiza LocalStorage imediatamente (otimista)
    const locais = this.loadLocalProcessos();
    const index = locais.findIndex(p => p.id === processo.id);
    let atualizados: MercadoInternoProcesso[];
    if (index >= 0) {
      atualizados = [...locais];
      atualizados[index] = processo;
    } else {
      atualizados = [processo, ...locais];
    }
    this.saveLocalProcessos(atualizados);

    // 2. Persiste no Firestore
    try {
      if (db) {
        await db.collection(FIRESTORE_COLLECTION_PROCESSO_MI).doc(processo.id).set(processo, { merge: true });
      }
    } catch (err) {
      console.warn('[MercadoInternoService] Falha ao persistir no Firestore, mantido no LocalStorage:', err);
    }
  }

  /**
   * Exclui um processo do Firestore e do LocalStorage
   */
  static async deleteProcesso(processoId: string): Promise<void> {
    const locais = this.loadLocalProcessos().filter(p => p.id !== processoId);
    this.saveLocalProcessos(locais);

    try {
      if (db) {
        await db.collection(FIRESTORE_COLLECTION_PROCESSO_MI).doc(processoId).delete();
      }
    } catch (err) {
      console.warn('[MercadoInternoService] Falha ao excluir do Firestore:', err);
    }
  }

  /**
   * Atualiza o estágio do processo gerando registro atômico no histórico (Requisitos 11 e 12)
   */
  static async changeStage(
    processo: MercadoInternoProcesso, 
    newStage: MercadoInternoStageId, 
    user: string,
    observacao?: string
  ): Promise<MercadoInternoProcesso> {
    if (processo.current_stage === newStage) return processo;

    const historyItem: MercadoInternoStageHistoryItem = {
      id: `hist_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      processId: processo.id,
      fromStage: processo.current_stage,
      toStage: newStage,
      changedBy: user,
      changedAt: new Date().toISOString(),
      observacao
    };

    const processoAtualizado: MercadoInternoProcesso = {
      ...processo,
      current_stage: newStage,
      historico: [historyItem, ...(processo.historico || [])],
      atualizadoEm: new Date().toISOString()
    };

    await this.persistProcesso(processoAtualizado);
    return processoAtualizado;
  }

  /**
   * Atualiza o estado de um item de checklist ou adiciona um item customizado (Requisitos 14, 16 e 17)
   */
  static async toggleChecklistItem(
    processo: MercadoInternoProcesso,
    itemId: string,
    user: string
  ): Promise<MercadoInternoProcesso> {
    const now = new Date().toISOString();
    const updatedChecklist = processo.checklist.map(item => {
      if (item.id === itemId) {
        const nextCompleted = !item.isCompleted;
        return {
          ...item,
          isCompleted: nextCompleted,
          completedBy: nextCompleted ? user : undefined,
          completedAt: nextCompleted ? now : undefined
        };
      }
      return item;
    });

    const processoAtualizado: MercadoInternoProcesso = {
      ...processo,
      checklist: updatedChecklist,
      atualizadoEm: now
    };

    await this.persistProcesso(processoAtualizado);
    return processoAtualizado;
  }

  /**
   * Adiciona um item customizado ao checklist apenas deste processo (Requisito 16)
   */
  static async addCustomChecklistItem(
    processo: MercadoInternoProcesso,
    label: string
  ): Promise<MercadoInternoProcesso> {
    const trimmed = label.trim();
    if (!trimmed) return processo;

    const newItem: MercadoInternoChecklistItem = {
      id: `chk_cust_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      label: trimmed,
      isDefault: false,
      isCompleted: false,
      sortOrder: (processo.checklist?.length || 0) + 1,
      createdAt: new Date().toISOString()
    };

    const processoAtualizado: MercadoInternoProcesso = {
      ...processo,
      checklist: [...(processo.checklist || []), newItem],
      atualizadoEm: new Date().toISOString()
    };

    await this.persistProcesso(processoAtualizado);
    return processoAtualizado;
  }

  /**
   * Adiciona um documento ao processo (Requisitos 19, 20, 22, 23, 26, 30)
   */
  static async addDocumento(
    processo: MercadoInternoProcesso,
    docData: Omit<MercadoInternoDocumento, 'id' | 'processId'>
  ): Promise<MercadoInternoProcesso> {
    const novoDoc: MercadoInternoDocumento = {
      id: `doc_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      processId: processo.id,
      ...docData
    };

    // Se for um documento do tipo Guia, podemos vincular opcionalmente o número da guia se estiver contido no nome
    let numeroGuiaAtualizado = processo.numeroGuia;
    if (docData.documentType === 'GUIA' && !processo.numeroGuia) {
      const match = docData.filename.match(/(?:guia|gr|rc)[_ -]?([0-9]{3,8})/i);
      if (match && match[1]) {
        numeroGuiaAtualizado = match[1];
      }
    }

    const processoAtualizado: MercadoInternoProcesso = {
      ...processo,
      numeroGuia: numeroGuiaAtualizado,
      documentos: [novoDoc, ...(processo.documentos || [])],
      atualizadoEm: new Date().toISOString()
    };

    await this.persistProcesso(processoAtualizado);
    return processoAtualizado;
  }

  /**
   * Exclui um documento do processo com rastreabilidade
   */
  static async deleteDocumento(
    processo: MercadoInternoProcesso,
    docId: string
  ): Promise<MercadoInternoProcesso> {
    const processoAtualizado: MercadoInternoProcesso = {
      ...processo,
      documentos: (processo.documentos || []).filter(d => d.id !== docId),
      atualizadoEm: new Date().toISOString()
    };

    await this.persistProcesso(processoAtualizado);
    return processoAtualizado;
  }

  /**
   * Altera a categoria de um documento existente
   */
  static async updateDocumentoType(
    processo: MercadoInternoProcesso,
    docId: string,
    newType: MercadoInternoDocType
  ): Promise<MercadoInternoProcesso> {
    const processoAtualizado: MercadoInternoProcesso = {
      ...processo,
      documentos: (processo.documentos || []).map(d => d.id === docId ? { ...d, documentType: newType } : d),
      atualizadoEm: new Date().toISOString()
    };

    await this.persistProcesso(processoAtualizado);
    return processoAtualizado;
  }
}
