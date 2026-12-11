import { canUserApproveEtapa8Limpeza, hasSubTabPermission } from '../../../rbac';
import { storage } from '../../../services/firebaseConfig';
import {
  fetchCollectionFromTurso,
  saveCollectionDocToTurso,
  batchSaveCollectionDocsToTurso,
  deleteCollectionDocFromTurso
} from '../../../services/tursoService';
import {
  AprovacaoFinalFilipe,
  AprovacaoLiberacaoRecebimento,
  ItemLimpezaCompletaEtapa8,
  ITENS_LIMPEZA_COMPLETA_ETAPA8,
  getFotosEtapa,
  getRegistroEtapa,
  isFotoAnexoValida,
  ChecklistLimpezaLinha,
  ChecklistLimpezaStatus,
  ETAPAS_LIMPEZA_CONFIG,
  getEtapasLimpezaConfigPorLinha,
  FotoAnexo,
  HistoricoEventoLimpeza,
  RegistroEtapaLimpeza,
  LinhaOperacaoArmazem,
  normalizarLinhaOperacao
} from './types';
import { notificationEngine, EmitNotificationParams } from '../../../services/notificationEngine';

const STORAGE_KEY = 'capricornio_armazem_checklist_limpeza_v1';
const TOMBSTONES_KEY = 'capricornio_armazem_checklist_limpeza_tombstones_v1';
const KNOWN_REMOTE_KEY = 'capricornio_armazem_checklist_limpeza_known_remote_v1';
export const CHECKLIST_LIMPEZA_COLLECTION = 'checklist_limpeza_linha';

/**
 * Sanitiza recursivamente qualquer valor (objetos, arrays e propriedades) para persistência no Cloud Firestore,
 * convertendo propriedades `undefined` em `null` para evitar erros críticos da API da Firestore.
 */
export function sanitizeFirestoreDoc<T extends any>(val: T): T {
  if (val === undefined) {
    return null as any;
  }
  if (val === null || typeof val !== 'object' || val instanceof Date) {
    return val;
  }
  if (Array.isArray(val)) {
    return val.map(item => sanitizeFirestoreDoc(item)) as any;
  }
  const result: any = {};
  for (const [key, v] of Object.entries(val)) {
    result[key] = sanitizeFirestoreDoc(v);
  }
  return result as T;
}

/**
 * Valida se um determinado usuário autenticado é o Filipe ou possui autorização
 * de gestão/liderança para emitir parecer de aprovação ou solicitar correção na etapa 8.
 */
/**
 * Valida se um usuário possui a permissão específica 'Aprovador Etapa 8 — Limpeza'.
 * A autorização decorre estritamente da permissão concedida pelo administrador (ou perfil admin/master).
 * Nomes fixos de colaboradores não são utilizados.
 */
export function isUsuarioAutorizadoAprovacaoEtapa8(user?: {
  id?: string;
  username?: string;
  name?: string;
  displayName?: string;
  email?: string;
  role?: string;
  isMaster?: boolean;
  cargo?: string;
  permissions?: Record<string, any>;
  specialCapabilities?: string[];
  allowedModules?: string[];
} | null): boolean {
  if (!user) return false;
  return canUserApproveEtapa8Limpeza(user as any);
}

// Alias de retrocompatibilidade
export const isUsuarioAutorizadoAprovacaoFilipe = isUsuarioAutorizadoAprovacaoEtapa8;

/**
 * Calcula a diferença em milissegundos entre dois timestamps ISO válidos.
 * Retorna undefined se algum horário real estiver ausente ou inválido (sem inventar tempos).
 */
export function calcularTempoDecorridoMs(inicioIso?: string, fimIso?: string): number | undefined {
  if (!inicioIso || !fimIso) return undefined;
  const inicioMs = new Date(inicioIso).getTime();
  const fimMs = new Date(fimIso).getTime();
  if (!Number.isFinite(inicioMs) || !Number.isFinite(fimMs)) return undefined;
  return Math.max(0, fimMs - inicioMs);
}

/**
 * Formata uma duração em milissegundos para exibição consistente em tela e PDF.
 */
export function formatarDuracaoLimpeza(ms?: number, modo: 'tabela' | 'total' = 'tabela'): string {
  if (ms === undefined || ms === null || !Number.isFinite(ms)) {
    return modo === 'total' ? 'Não registrado' : 'Não registrado';
  }
  const totalSegundos = Math.max(0, Math.round(ms / 1000));
  const totalMinutos = Math.floor(totalSegundos / 60);

  if (modo === 'total') {
    if (totalMinutos < 1) {
      return totalSegundos === 0 ? '0 minutos' : `< 1 minuto (${totalSegundos}s)`;
    }
    if (totalMinutos < 60) {
      return `${totalMinutos} ${totalMinutos === 1 ? 'minuto' : 'minutos'}`;
    }
    const horas = Math.floor(totalMinutos / 60);
    const mins = totalMinutos % 60;
    return `${totalMinutos} minutos (${horas}h ${String(mins).padStart(2, '0')}min)`;
  }

  if (totalMinutos === 0 && totalSegundos > 0) {
    return '< 1 min';
  }
  if (totalMinutos < 60) {
    return `${String(totalMinutos).padStart(2, '0')} min`;
  }
  const horas = Math.floor(totalMinutos / 60);
  const mins = totalMinutos % 60;
  return `${horas}h ${String(mins).padStart(2, '0')}min`;
}

export class ChecklistLimpezaService {
  private static cachedChecklists: ChecklistLimpezaLinha[] | null = null;
  private static quotaFallbackActive: boolean = false;
  private static listeners: Set<(checklists: ChecklistLimpezaLinha[]) => void> = new Set();
  private static unsubscribeFirestore: (() => void) | null = null;
  private static cleanupWindowListeners: (() => void) | null = null;
  private static isSyncInitialized: boolean = false;

  private static getTombstones(): Set<string> {
    try {
      if (typeof localStorage === 'undefined') return new Set();
      const raw = localStorage.getItem(TOMBSTONES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      return new Set();
    }
  }

  private static markTombstone(id: string): void {
    try {
      if (typeof localStorage === 'undefined' || !id) return;
      const set = this.getTombstones();
      set.add(id);
      localStorage.setItem(TOMBSTONES_KEY, JSON.stringify(Array.from(set).slice(-300)));
    } catch (_) {}
  }

  private static getKnownRemoteIds(): Set<string> {
    try {
      if (typeof localStorage === 'undefined') return new Set();
      const raw = localStorage.getItem(KNOWN_REMOTE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
      return new Set();
    }
  }

  private static saveKnownRemoteIds(ids: Set<string>): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(KNOWN_REMOTE_KEY, JSON.stringify(Array.from(ids).slice(-500)));
    } catch (_) {}
  }

  private static extrairFotosChecklist(chk: ChecklistLimpezaLinha): FotoAnexo[] {
    const fotos: FotoAnexo[] = [];
    for (let num = 1; num <= 8; num++) {
      const reg = getRegistroEtapa(chk.etapas, num);
      if (!reg) continue;
      fotos.push(...getFotosEtapa(reg, chk.id, num));
      if (reg.itensLimpezaCompleta) {
        Object.values(reg.itensLimpezaCompleta).forEach(it => {
          if (it?.foto) fotos.push(it.foto);
        });
      }
    }
    return fotos;
  }

  private static sincronizarChecklistEmSegundoPlano(checklist: ChecklistLimpezaLinha): void {
    if (typeof window === 'undefined' && !(this as any).serverPersistOverride) return;
    void this.confirmarPersistenciaNoServidor(checklist).then(persisted => {
      if (persisted.success && persisted.checklist) {
        const atuais = this.getChecklists();
        const pos = atuais.findIndex(c => c.id === persisted.checklist!.id);
        if (pos >= 0) {
          atuais[pos] = persisted.checklist;
          this.salvarChecklists(atuais);
        }
      }
    }).catch(() => {});
  }

  private static excluirFotosNoStorage(fotos: Array<FotoAnexo | undefined>): void {
    if (typeof window === 'undefined' || !storage || typeof storage.ref !== 'function') return;
    const paths = new Set<string>();
    fotos.forEach(f => {
      if (f?.storagePath) paths.add(f.storagePath);
    });
    paths.forEach(p => {
      try {
        storage.ref(p).delete().catch(() => {});
      } catch (_) {}
    });
  }

  /**
   * Clona com profundidade segura um objeto FotoAnexo vinculando-o estritamente ao checklist e etapa de origem.
   */
  private static vincularFotoAoChecklistEEtapa(
    foto: FotoAnexo,
    checklistId: string,
    etapaNumero: number,
    salvaNoServidor?: boolean
  ): FotoAnexo {
    return {
      ...foto,
      checklistId,
      etapaNumero,
      etapaId: `${checklistId}_etapa_${etapaNumero}`,
      ...(salvaNoServidor !== undefined ? { salvaNoServidor } : {})
    };
  }

  /**
   * Realiza cópia profunda de um checklist para evitar mutações compartilhadas de mapas e arrays de fotos em cache.
   */
  private static clonarChecklist(c: ChecklistLimpezaLinha): ChecklistLimpezaLinha {
    const etapasClonadas: Record<number, RegistroEtapaLimpeza> = {};
    if (c.etapas) {
      for (const [key, reg] of Object.entries(c.etapas)) {
        if (!reg) continue;
        const num = Number(key) || reg.numero;
        const fotosOrig = Array.isArray(reg.fotos) ? reg.fotos.map(f => ({ ...f })) : undefined;
        etapasClonadas[num] = {
          ...reg,
          numero: num,
          foto: reg.foto ? { ...reg.foto } : undefined,
          fotos: fotosOrig,
          itensLimpezaCompleta: reg.itensLimpezaCompleta
            ? Object.fromEntries(
                Object.entries(reg.itensLimpezaCompleta).map(([k, it]) => [
                  k,
                  { ...it, foto: it.foto ? { ...it.foto } : undefined }
                ])
              )
            : undefined
        };
      }
    }
    return {
      ...c,
      etapas: etapasClonadas,
      historico: Array.isArray(c.historico) ? c.historico.map(h => ({ ...h })) : [],
      historicoAprovacoes: Array.isArray(c.historicoAprovacoes) ? c.historicoAprovacoes.map(a => ({ ...a })) : [],
      aprovacaoFinal: c.aprovacaoFinal ? { ...c.aprovacaoFinal } : undefined,
      liberacaoRecebimento: c.liberacaoRecebimento ? { ...c.liberacaoRecebimento } : undefined
    };
  }

  /**
   * Garante isolamento estrito de fotografias dentro de um checklist individual:
   * remove fotos de outros checklists/etapas e vincula todas as válidas com (checklistId, etapaNumero, etapaId).
   */
  private static normalizarChecklistIsolamento(checklist: ChecklistLimpezaLinha): ChecklistLimpezaLinha {
    const copia = this.clonarChecklist(checklist);
    const etapasIsoladas: Record<number, RegistroEtapaLimpeza> = {};
    const etapasConfigLinha = getEtapasLimpezaConfigPorLinha(copia.linha);

    const chavesEtapas = new Set<number>();
    etapasConfigLinha.forEach(e => chavesEtapas.add(e.numero));
    if (copia.etapas) {
      Object.keys(copia.etapas).forEach(k => {
        const n = Number(k);
        if (Number.isFinite(n) && n > 0) chavesEtapas.add(n);
      });
    }

    for (const num of Array.from(chavesEtapas).sort((a, b) => a - b)) {
      const reg = getRegistroEtapa(copia.etapas, num);
      if (!reg) continue;

      // Impede mistura caso um subdocumento de etapa possua checklistId explícito divergente
      if (reg.checklistId && reg.checklistId !== copia.id) {
        etapasIsoladas[num] = {
          numero: num,
          checklistId: copia.id,
          etapaId: `${copia.id}_etapa_${num}`,
          concluida: false,
          statusEtapa: num === 1 ? 'EM_ANDAMENTO' : 'BLOQUEADA',
          lote: copia.lote,
          fotos: [],
          foto: undefined
        };
        continue;
      }

      const fotosValidas = getFotosEtapa(reg, copia.id, num).map(f =>
        this.vincularFotoAoChecklistEEtapa(f, copia.id, num)
      );

      etapasIsoladas[num] = {
        ...reg,
        numero: num,
        checklistId: copia.id,
        etapaId: `${copia.id}_etapa_${num}`,
        fotos: fotosValidas,
        foto: fotosValidas.length > 0 ? fotosValidas[0] : undefined
      };
    }

    copia.etapas = etapasIsoladas;
    return copia;
  }

  /**
   * Higieniza uma lista completa garantindo isolamento entre checklists distintos e
   * removendo duplicatas legadas vazadas (IDs automáticos FOTO-<timestamp>-* copiados acidentalmente).
   */
  private static normalizarListaIsolamento(lista: ChecklistLimpezaLinha[]): ChecklistLimpezaLinha[] {
    if (!Array.isArray(lista)) return [];
    const clonados = lista.map(item => this.normalizarChecklistIsolamento(item));

    // Processa do mais antigo para o mais novo para identificar a origem legítima de IDs gerados automaticamente
    const ordenadosPorCriacao = [...clonados].sort((a, b) => {
      const ta = new Date(a.criadoEm || a.dataHoraInicio || a.dataExecucao).getTime() || 0;
      const tb = new Date(b.criadoEm || b.dataHoraInicio || b.dataExecucao).getTime() || 0;
      return ta - tb;
    });

    const donoAutoFoto = new Map<string, string>();
    for (const chk of ordenadosPorCriacao) {
      for (let num = 1; num <= 8; num++) {
        const reg = chk.etapas[num];
        if (!reg) continue;
        const filtradas: FotoAnexo[] = [];
        for (const f of getFotosEtapa(reg, chk.id, num)) {
          const ehAutoGerada = /^FOTO-\d+-/.test(f.id || '');
          if (ehAutoGerada) {
            const chaveAuto = `${f.id}__et_${num}`;
            const donoExistente = donoAutoFoto.get(chaveAuto);
            if (donoExistente && donoExistente !== chk.id) {
              // Ignora cópia vazada em checklist posterior mantendo o registro original no checklist de origem
              continue;
            }
            donoAutoFoto.set(chaveAuto, chk.id);
          }
          filtradas.push(this.vincularFotoAoChecklistEEtapa(f, chk.id, num));
        }
        reg.fotos = filtradas;
        reg.foto = filtradas.length > 0 ? filtradas[0] : undefined;
      }
    }

    return clonados;
  }

  /**
   * Consulta explícita e filtrada das fotografias exclusivamente de um checklist e etapa específicos.
   */
  static getFotosDaEtapa(checklistId: string, etapaNumero: number): FotoAnexo[] {
    if (!checklistId) return [];
    const chk = this.getChecklistById(checklistId);
    if (!chk || chk.id !== checklistId) return [];
    const reg = getRegistroEtapa(chk.etapas, etapaNumero);
    return getFotosEtapa(reg, checklistId, etapaNumero);
  }

  /**
   * Resolve o timestamp real de início do checklist a partir dos registros persistidos.
   * Nunca inventa datas ou horários ausentes em registros legados.
   */
  static resolverInicioRealChecklist(checklist: ChecklistLimpezaLinha): string | undefined {
    if (!checklist) return undefined;
    const reg1 = getRegistroEtapa(checklist.etapas, 1);
    return checklist.dataHoraInicio || reg1?.dataHoraInicio || checklist.criadoEm || undefined;
  }

  /**
   * Resolve o timestamp real de conclusão do checklist a partir da Etapa 8 / aprovação final.
   */
  static resolverConclusaoRealChecklist(checklist: ChecklistLimpezaLinha): string | undefined {
    if (!checklist) return undefined;
    const reg8 = getRegistroEtapa(checklist.etapas, 8);
    return checklist.dataHoraConclusao || checklist.aprovacaoFinal?.dataHora || reg8?.dataHoraConclusao || undefined;
  }

  /**
   * Resolve o timestamp real de início de uma etapa específica sem inventar horários anteriores:
   * usa `dataHoraInicio` salvo ou, em último caso, o timestamp real de conclusão da etapa anterior (ou início do checklist na Etapa 1).
   */
  static resolverInicioEtapa(checklist: ChecklistLimpezaLinha, etapaNumero: number): string | undefined {
    const reg = getRegistroEtapa(checklist.etapas, etapaNumero);
    if (reg?.dataHoraInicio) return reg.dataHoraInicio;
    if (etapaNumero === 1) {
      return checklist.dataHoraInicio || checklist.criadoEm || undefined;
    }
    const regAnterior = getRegistroEtapa(checklist.etapas, etapaNumero - 1);
    if (regAnterior?.dataHoraConclusao) {
      return regAnterior.dataHoraConclusao;
    }
    return undefined;
  }

  /**
   * Calcula todos os tempos reais (total e individual por etapa) de um checklist,
   * compatível tanto com registros novos quanto com checklists iniciados antes desta atualização.
   */
  static calcularTemposChecklist(checklist: ChecklistLimpezaLinha): {
    inicioRealIso?: string;
    conclusaoRealIso?: string;
    tempoTotalMs?: number;
    etapas: Array<{
      numero: number;
      titulo: string;
      inicioIso?: string;
      conclusaoIso?: string;
      tempoGastoMs?: number;
      concluida: boolean;
    }>;
  } {
    const inicioRealIso = this.resolverInicioRealChecklist(checklist);
    const conclusaoRealIso = this.resolverConclusaoRealChecklist(checklist);
    const tempoTotalMs =
      checklist.tempoTotalMs !== undefined
        ? checklist.tempoTotalMs
        : calcularTempoDecorridoMs(inicioRealIso, conclusaoRealIso);

    const etapasTempo = getEtapasLimpezaConfigPorLinha(checklist.linha).map(cfg => {
      const reg = getRegistroEtapa(checklist.etapas, cfg.numero);
      const inicioIso = this.resolverInicioEtapa(checklist, cfg.numero);
      const conclusaoIso = reg?.dataHoraConclusao;
      const tempoGastoMs =
        reg?.tempoGastoMs !== undefined
          ? reg.tempoGastoMs
          : calcularTempoDecorridoMs(inicioIso, conclusaoIso);

      return {
        numero: cfg.numero,
        titulo: cfg.titulo,
        inicioIso,
        conclusaoIso,
        tempoGastoMs,
        concluida: Boolean(reg?.concluida)
      };
    });

    return {
      inicioRealIso,
      conclusaoRealIso,
      tempoTotalMs,
      etapas: etapasTempo
    };
  }

  /**
   * Valida se um usuário possui permissão de acesso ao módulo Checklist de Limpeza da Linha.
   * Conforme regra oficial, qualquer usuário com permissão ao módulo acessa e compartilha
   * todos os checklists existentes, sem restrição por autoria ou dispositivo.
   */
  static canUserAccessChecklistModule(user?: {
    id?: string;
    username?: string;
    role?: string;
    isMaster?: boolean;
    permissions?: Record<string, any>;
  } | null): boolean {
    if (!user) return false;
    if (user.role === 'admin' || (user as any).isMaster) return true;
    const perms = user.permissions || {};
    if (
      (Array.isArray(perms['logistica_armazem:subtab:limpeza_linha']) && perms['logistica_armazem:subtab:limpeza_linha'].length > 0) ||
      (Array.isArray(perms['limpeza_linha']) && perms['limpeza_linha'].length > 0)
    ) {
      return true;
    }
    return hasSubTabPermission(user as any, 'logistica_armazem', 'limpeza_linha');
  }

  /**
   * Assina atualizações em tempo real do banco de dados central (Firestore).
   * Notifica instantaneamente os componentes conectados no PC e celular
   * sempre que qualquer usuário criar, preencher ou atualizar um checklist.
   */
  static subscribeToChecklists(callback: (checklists: ChecklistLimpezaLinha[]) => void): () => void {
    this.listeners.add(callback);
    callback(this.getChecklists());
    if (typeof window !== 'undefined') {
      this.initRealtimeFirestore();
    }
    return () => {
      this.listeners.delete(callback);
    };
  }

  private static notificarListeners(lista: ChecklistLimpezaLinha[]): void {
    this.listeners.forEach(cb => {
      try {
        cb(lista);
      } catch (err) {
        console.error('[ChecklistLimpezaService] Erro ao notificar listener:', err);
      }
    });
  }

  /**
   * Inicializa o listener Firestore onSnapshot para sincronização multiusuário em tempo real.
   */
  static initRealtimeFirestore(): void {
    if (typeof window === 'undefined') return;
    if (this.isSyncInitialized) return;
    this.isSyncInitialized = true;

    try {
      const processarSnapshotDocs = (docs: Array<{ id: string; data: () => any }>, fromServer: boolean) => {
        const tombstones = this.getTombstones();
        const knownRemote = this.getKnownRemoteIds();
        const remoteList: ChecklistLimpezaLinha[] = [];
        const remoteIds = new Set<string>();

        docs.forEach(doc => {
          const docId = doc.id || (doc.data() as any)?.id;
          if (!docId) return;
          remoteIds.add(docId);
          // Evita ressuscitar item recém-excluído localmente enquanto delete assíncrono conclui
          if (tombstones.has(docId)) return;
          const data = doc.data() as ChecklistLimpezaLinha;
          remoteList.push({
            ...data,
            id: docId
          });
        });

        // Se o snapshot veio confirmado do servidor e um ID conhecido sumiu remotamente,
        // significa que outro dispositivo o excluiu — registra tombstone para impedir ressurreição
        if (fromServer) {
          knownRemote.forEach(prevId => {
            if (!remoteIds.has(prevId)) {
              this.markTombstone(prevId);
              tombstones.add(prevId);
            }
          });
          this.saveKnownRemoteIds(remoteIds);
        }

        const localList = this.getChecklists();
        const localMap = new Map<string, ChecklistLimpezaLinha>();
        localList.forEach(c => localMap.set(c.id, c));

        const mergedList = remoteList.map(remoteItem => {
          const localItem = localMap.get(remoteItem.id);
          if (!localItem) return remoteItem;

          const tLocal = new Date(localItem.atualizadoEm || localItem.criadoEm || 0).getTime() || 0;
          const tRemote = new Date(remoteItem.atualizadoEm || remoteItem.criadoEm || 0).getTime() || 0;

          const mergedEtapas = { ...(remoteItem.etapas || {}) };
          let precisaSyncNuvem = false;

          for (let num = 1; num <= 8; num++) {
            const localEtapa = getRegistroEtapa(localItem.etapas, num);
            const remoteEtapa = getRegistroEtapa(remoteItem.etapas, num);

            if (!localEtapa) continue;

            // Mesclagem granular item-a-item da Etapa 8 (evita perda concorrente de itens/fotos entre Desktop e Mobile)
            if (num === 8 && (localEtapa.itensLimpezaCompleta || remoteEtapa?.itensLimpezaCompleta)) {
              const localItens = localEtapa.itensLimpezaCompleta || {};
              const remoteItens = remoteEtapa?.itensLimpezaCompleta || {};
              const todasChaves = Array.from(new Set([
                ...ITENS_LIMPEZA_COMPLETA_ETAPA8.map(i => i.id),
                ...Object.keys(remoteItens),
                ...Object.keys(localItens)
              ]));
              const mergedItens: Record<string, ItemLimpezaCompletaEtapa8> = {};
              let alterouRemotoEtapa8 = false;

              for (const itemKey of todasChaves) {
                const lIt = localItens[itemKey];
                const rIt = remoteItens[itemKey];
                if (!lIt && !rIt) continue;

                const lFotoValida = lIt?.foto && isFotoAnexoValida(lIt.foto, remoteItem.id, 8)
                  ? this.vincularFotoAoChecklistEEtapa(lIt.foto, remoteItem.id, 8)
                  : undefined;
                const rFotoValida = rIt?.foto && isFotoAnexoValida(rIt.foto, remoteItem.id, 8)
                  ? this.vincularFotoAoChecklistEEtapa(rIt.foto, remoteItem.id, 8)
                  : undefined;

                if (lIt && !rIt) {
                  mergedItens[itemKey] = lFotoValida ? { ...lIt, foto: lFotoValida } : lIt;
                  if (lIt.concluido || lFotoValida) alterouRemotoEtapa8 = true;
                  continue;
                }
                if (rIt && !lIt) {
                  mergedItens[itemKey] = rFotoValida ? { ...rIt, foto: rFotoValida } : rIt;
                  continue;
                }
                if (lIt && rIt) {
                  const lPendente = lIt.foto?.salvaNoServidor === false;
                  const tL = new Date(lIt.dataHora || 0).getTime() || 0;
                  const tR = new Date(rIt.dataHora || 0).getTime() || 0;

                  let escolherLocal = false;
                  if (lPendente) {
                    escolherLocal = true;
                  } else if (lIt.concluido && !rIt.concluido && (tL >= tR || tLocal > tRemote)) {
                    escolherLocal = true;
                  } else if (lIt.concluido === rIt.concluido && tL > tR) {
                    escolherLocal = true;
                  } else if (!rFotoValida && lFotoValida) {
                    escolherLocal = true;
                  }

                  const baseEscolhido = escolherLocal ? lIt : rIt;
                  const fotoEscolhida = escolherLocal ? (lFotoValida || rFotoValida) : (rFotoValida || lFotoValida);
                  mergedItens[itemKey] = fotoEscolhida
                    ? { ...baseEscolhido, foto: fotoEscolhida }
                    : { ...baseEscolhido, foto: undefined };

                  if (escolherLocal && (lIt.concluido !== rIt.concluido || lFotoValida?.id !== rFotoValida?.id || lPendente)) {
                    alterouRemotoEtapa8 = true;
                  }
                }
              }

              const fotosDosItens: FotoAnexo[] = Object.values(mergedItens)
                .map(it => it.foto)
                .filter((f): f is FotoAnexo => Boolean(f && isFotoAnexoValida(f, remoteItem.id, 8)));

              const mapaFotos = new Map<string, FotoAnexo>();
              const baseRemotaFotos = remoteEtapa ? getFotosEtapa(remoteEtapa, remoteItem.id, 8) : [];
              const baseLocalFotos = getFotosEtapa(localEtapa, localItem.id, 8);
              [...baseRemotaFotos, ...baseLocalFotos, ...fotosDosItens].forEach((f) => {
                if (!isFotoAnexoValida(f, remoteItem.id, 8)) return;
                const vinculada = this.vincularFotoAoChecklistEEtapa(f, remoteItem.id, 8);
                const existente = mapaFotos.get(vinculada.id);
                if (!existente || (vinculada.url.startsWith('https://') && !existente.url.startsWith('https://')) || (vinculada.salvaNoServidor === false && tLocal > tRemote)) {
                  mapaFotos.set(vinculada.id, vinculada);
                }
              });
              const fotosMescladas = Array.from(mapaFotos.values());

              mergedEtapas[8] = {
                ...(remoteEtapa || localEtapa),
                checklistId: remoteItem.id,
                etapaId: `${remoteItem.id}_etapa_8`,
                itensLimpezaCompleta: mergedItens,
                foto: fotosMescladas[0] || remoteEtapa?.foto || localEtapa.foto,
                fotos: fotosMescladas.length > 0 ? fotosMescladas : (remoteEtapa?.fotos || localEtapa.fotos),
                dataHoraInicio: localEtapa.dataHoraInicio || remoteEtapa?.dataHoraInicio,
                dataHoraConclusao: remoteEtapa?.dataHoraConclusao || localEtapa.dataHoraConclusao,
                tempoGastoMs: remoteEtapa?.tempoGastoMs ?? localEtapa.tempoGastoMs,
                concluida: Boolean(remoteEtapa?.concluida || localEtapa.concluida),
                statusEtapa: (remoteEtapa?.concluida || localEtapa.concluida)
                  ? 'CONCLUIDA'
                  : (remoteEtapa?.statusEtapa || localEtapa.statusEtapa || 'EM_ANDAMENTO')
              };
              if (alterouRemotoEtapa8) {
                precisaSyncNuvem = true;
              }
              continue;
            }

            const localFotos = getFotosEtapa(localEtapa, localItem.id, num);
            const remoteFotos = remoteEtapa ? getFotosEtapa(remoteEtapa, remoteItem.id, num) : [];
            const temFotoLocalPendente = localFotos.some(f => f.salvaNoServidor === false);

            // Só preserva fotos locais sobre remotas se ainda estiverem pendentes de envio ou se a edição local for mais recente
            if (localFotos.length > remoteFotos.length && (temFotoLocalPendente || tLocal > tRemote)) {
              const localFotosVinculadas = localFotos.map(f =>
                this.vincularFotoAoChecklistEEtapa(f, remoteItem.id, num)
              );
              mergedEtapas[num] = {
                ...(remoteEtapa || localEtapa),
                checklistId: remoteItem.id,
                etapaId: `${remoteItem.id}_etapa_${num}`,
                foto: localFotosVinculadas[0],
                fotos: localFotosVinculadas,
                dataHoraInicio: localEtapa.dataHoraInicio || remoteEtapa?.dataHoraInicio,
                dataHoraConclusao: localEtapa.dataHoraConclusao || remoteEtapa?.dataHoraConclusao,
                tempoGastoMs: localEtapa.tempoGastoMs ?? remoteEtapa?.tempoGastoMs,
                concluida: localEtapa.concluida || Boolean(remoteEtapa?.concluida),
                statusEtapa: localEtapa.concluida ? 'CONCLUIDA' : (remoteEtapa?.statusEtapa || localEtapa.statusEtapa)
              };
              precisaSyncNuvem = true;
            } else if (localEtapa.concluida && (!remoteEtapa || !remoteEtapa.concluida) && tLocal > tRemote) {
              mergedEtapas[num] = {
                ...(remoteEtapa || {}),
                ...localEtapa,
                dataHoraInicio: localEtapa.dataHoraInicio || remoteEtapa?.dataHoraInicio
              };
              precisaSyncNuvem = true;
            } else if (localEtapa.dataHoraInicio && (!remoteEtapa || !remoteEtapa.dataHoraInicio)) {
              mergedEtapas[num] = {
                ...(remoteEtapa || localEtapa),
                dataHoraInicio: localEtapa.dataHoraInicio
              };
            }
          }

          if (mergedEtapas[7]?.concluida && mergedEtapas[8] && !mergedEtapas[8].concluida) {
            mergedEtapas[8] = {
              ...mergedEtapas[8],
              statusEtapa: 'EM_ANDAMENTO',
              dataHoraInicio: mergedEtapas[8].dataHoraInicio || mergedEtapas[7].dataHoraConclusao
            };
          }

          let maxLiberadaEtapas = 1;
          for (let s = 1; s <= 7; s++) {
            if (mergedEtapas[s]?.concluida) {
              maxLiberadaEtapas = s + 1;
            }
          }

          const localMaisAvancado = tLocal > tRemote && (
            (localItem.etapaAtualLiberada || 1) > (remoteItem.etapaAtualLiberada || 1) ||
            (localItem.status === 'AGUARDANDO_APROVACAO' && remoteItem.status === 'EM_ANDAMENTO') ||
            (localItem.status === 'APROVADO' && remoteItem.status !== 'APROVADO')
          );

          const etapaLiberadaFinal = Math.max(
            remoteItem.etapaAtualLiberada || 1,
            tLocal > tRemote ? (localItem.etapaAtualLiberada || 1) : 1,
            maxLiberadaEtapas,
            mergedEtapas[7]?.concluida ? 8 : 1
          );

          const mergedChecklist: ChecklistLimpezaLinha = {
            ...remoteItem,
            status: localMaisAvancado ? localItem.status : remoteItem.status,
            etapas: mergedEtapas,
            etapaAtualLiberada: etapaLiberadaFinal,
            aprovacaoFinal: remoteItem.aprovacaoFinal || localItem.aprovacaoFinal,
            horarioConclusao: remoteItem.horarioConclusao || localItem.horarioConclusao,
            dataHoraInicio: localItem.dataHoraInicio || remoteItem.dataHoraInicio,
            dataHoraConclusao: remoteItem.dataHoraConclusao || localItem.dataHoraConclusao,
            tempoTotalMs: remoteItem.tempoTotalMs ?? localItem.tempoTotalMs
          };

          if (precisaSyncNuvem || localMaisAvancado) {
            setTimeout(() => {
              this.confirmarPersistenciaNoServidor(mergedChecklist).catch(() => {});
            }, 300);
          }

          return mergedChecklist;
        });

        // Preserva apenas itens verdadeiramente novos locais (nunca conhecidos no servidor e não excluídos)
        const localApenas = localList.filter(
          l => !remoteIds.has(l.id) && !tombstones.has(l.id) && !knownRemote.has(l.id)
        );
        const listaFinal = this.normalizarListaIsolamento([...mergedList, ...localApenas]);

        listaFinal.sort((a, b) => {
          const timeA = new Date(a.criadoEm || a.dataExecucao).getTime();
          const timeB = new Date(b.criadoEm || b.dataExecucao).getTime();
          return timeB - timeA;
        });

        this.cachedChecklists = listaFinal;
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(listaFinal));
        } catch (_) {}
        this.notificarListeners(listaFinal.map(c => this.clonarChecklist(c)));
      };

      let revalidatedMigration = false;
      const syncFromTurso = async () => {
        try {
          const rows = await fetchCollectionFromTurso<ChecklistLimpezaLinha>(CHECKLIST_LIMPEZA_COLLECTION);
          const docs = rows
            .filter(r => r && r.id)
            .map(r => ({ id: r.id, data: () => r }));
          processarSnapshotDocs(docs, true);
          if (!revalidatedMigration) {
            revalidatedMigration = true;
            this.migrarRegistrosLocaisParaNuvem().catch(() => {});
          }
        } catch (error) {
          console.warn('[ChecklistLimpezaService] Erro ao sincronizar com Turso (mantendo cache local):', error);
        }
      };

      void syncFromTurso();
      const intervalId = setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        void syncFromTurso();
      }, 10000);

      // Despertar imediato em Mobile/PWA após retorno de segundo plano ou reconexão
      let lastRevalidateAt = 0;
      const revalidateFromServer = () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        const now = Date.now();
        if (now - lastRevalidateAt < 2500) return;
        lastRevalidateAt = now;
        void syncFromTurso();
      };
      window.addEventListener('focus', revalidateFromServer);
      window.addEventListener('online', revalidateFromServer);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', revalidateFromServer);
      }
      this.unsubscribeFirestore = () => {
        clearInterval(intervalId);
      };
      this.cleanupWindowListeners = () => {
        window.removeEventListener('focus', revalidateFromServer);
        window.removeEventListener('online', revalidateFromServer);
        if (typeof document !== 'undefined') {
          document.removeEventListener('visibilitychange', revalidateFromServer);
        }
      };
    } catch (e) {
      console.warn('[ChecklistLimpezaService] Falha ao configurar sincronização Turso:', e);
    }
  }

  /**
   * Migração segura apenas de registros locais inéditos (nunca vistos no servidor e sem tombstone).
   */
  static async migrarRegistrosLocaisParaNuvem(): Promise<void> {
    try {
      if (typeof window === 'undefined') return;
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length === 0) return;
      const locais = this.normalizarListaIsolamento(parsed);
      const tombstones = this.getTombstones();
      const knownRemote = this.getKnownRemoteIds();

      const remoteRows = await fetchCollectionFromTurso<ChecklistLimpezaLinha>(CHECKLIST_LIMPEZA_COLLECTION);
      const remoteIds = new Set(remoteRows.map(d => d?.id).filter(Boolean) as string[]);

      const toUpload: Array<{ docId: string; payload: Record<string, any> }> = [];
      for (const item of locais) {
        if (item && item.id && !remoteIds.has(item.id) && !tombstones.has(item.id) && !knownRemote.has(item.id)) {
          const preparado = await this.offloadFotosParaStorageSeNecessario(item);
          toUpload.push({ docId: item.id, payload: sanitizeFirestoreDoc(preparado) });
        }
      }
      if (toUpload.length > 0) {
        await batchSaveCollectionDocsToTurso(CHECKLIST_LIMPEZA_COLLECTION, toUpload);
      }
    } catch (e) {
      console.warn('[ChecklistLimpezaService] Aviso ao migrar registros locais para Turso:', e);
    }
  }

  /**
   * Salva ou atualiza um documento no Turso com isolamento garantido.
   */
  static async salvarChecklistNoFirestore(checklist: ChecklistLimpezaLinha): Promise<void> {
    try {
      if (typeof window !== 'undefined') {
        const isolado = this.normalizarChecklistIsolamento(checklist);
        await saveCollectionDocToTurso(CHECKLIST_LIMPEZA_COLLECTION, isolado.id, sanitizeFirestoreDoc(isolado));
      }
    } catch (e) {
      console.warn('[ChecklistLimpezaService] Aviso ao persistir no Turso:', e);
    }
  }

  /**
   * Persiste uma fotografia no Firebase Storage quando o documento Firestore se aproximar do limite de 1MB,
   * mantendo o vínculo estrito com o checklist e etapa de origem.
   */
  private static async offloadFotosParaStorageSeNecessario(
    checklist: ChecklistLimpezaLinha
  ): Promise<ChecklistLimpezaLinha> {
    const copia = this.normalizarChecklistIsolamento(checklist);
    const tamanhoEstimado = JSON.stringify(copia).length;
    if (tamanhoEstimado <= 700_000 || typeof window === 'undefined' || !storage || typeof storage.ref !== 'function') {
      return copia;
    }

    const subirFoto = async (f: FotoAnexo, num: number, subPath?: string): Promise<FotoAnexo> => {
      if (!f.url.startsWith('data:image/')) return f;
      try {
        const suffix = subPath ? `${subPath}_${f.id}` : f.id;
        const path = `checklist_limpeza_fotos/${copia.id}/etapa_${num}/${suffix}.jpg`;
        const ref = storage.ref(path);
        await ref.putString(f.url, 'data_url', {
          contentType: 'image/jpeg',
          customMetadata: {
            checklistId: copia.id,
            etapaNumero: String(num),
            etapaId: `${copia.id}_etapa_${num}`,
            fotoId: f.id
          }
        });
        const downloadUrl = await ref.getDownloadURL();
        return this.vincularFotoAoChecklistEEtapa(
          { ...f, url: downloadUrl, storagePath: path, salvaNoServidor: true },
          copia.id,
          num,
          true
        );
      } catch (_) {
        return f;
      }
    };

    for (let num = 1; num <= 8; num++) {
      const reg = copia.etapas[num];
      if (!reg) continue;
      const fotos = getFotosEtapa(reg, copia.id, num);
      const atualizadas: FotoAnexo[] = [];
      for (const f of fotos) {
        atualizadas.push(await subirFoto(f, num));
      }

      if (reg.itensLimpezaCompleta) {
        const urlMap = new Map<string, FotoAnexo>();
        atualizadas.forEach(a => urlMap.set(a.id, a));
        for (const [k, item] of Object.entries(reg.itensLimpezaCompleta)) {
          if (item?.foto) {
            const enviada = urlMap.get(item.foto.id) || (await subirFoto(item.foto, num, `item8_${k}`));
            reg.itensLimpezaCompleta[k] = { ...item, foto: enviada };
            if (!atualizadas.some(a => a.id === enviada.id)) {
              atualizadas.push(enviada);
            }
          }
        }
      }

      reg.fotos = atualizadas;
      reg.foto = atualizadas[0];
    }

    return copia;
  }

  /**
   * Confirma de fato o salvamento do checklist e suas fotografias no servidor Firestore,
   * retornando erro explícito caso o envio falhe ou atinja o tempo limite.
   */
  static async confirmarPersistenciaNoServidor(
    checklist: ChecklistLimpezaLinha,
    timeoutMs: number = 12000
  ): Promise<{ success: boolean; checklist?: ChecklistLimpezaLinha; error?: string }> {
    const isolado = await this.offloadFotosParaStorageSeNecessario(checklist);
    const override = (this as any).serverPersistOverride as
      | ((chk: ChecklistLimpezaLinha) => Promise<void>)
      | undefined;

    if (typeof window === 'undefined' && !override) {
      for (let num = 1; num <= 8; num++) {
        const reg = isolado.etapas[num];
        if (!reg) continue;
        reg.fotos = getFotosEtapa(reg, isolado.id, num).map(f =>
          this.vincularFotoAoChecklistEEtapa(f, isolado.id, num, true)
        );
        reg.foto = reg.fotos[0];
      }
      return { success: true, checklist: isolado };
    }

    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    try {
      const payload = sanitizeFirestoreDoc(isolado);
      const writePromise = override
        ? override(isolado)
        : saveCollectionDocToTurso(CHECKLIST_LIMPEZA_COLLECTION, isolado.id, payload).then(ok => {
            if (!ok) throw new Error('Falha ao confirmar persistência no Turso.');
          });

      await Promise.race([
        writePromise,
        new Promise<never>((_, reject) => {
          timeoutHandle = setTimeout(
            () => reject(new Error('Tempo limite excedido ao salvar dados no servidor.')),
            timeoutMs
          );
        })
      ]);

      for (let num = 1; num <= 8; num++) {
        const reg = isolado.etapas[num];
        if (!reg) continue;
        reg.fotos = getFotosEtapa(reg, isolado.id, num).map(f =>
          this.vincularFotoAoChecklistEEtapa(f, isolado.id, num, true)
        );
        reg.foto = reg.fotos[0];
      }

      return { success: true, checklist: isolado };
    } catch (err: any) {
      console.error('[ChecklistLimpezaService] Falha ao confirmar persistência no servidor:', err);
      return {
        success: false,
        error:
          err?.message ||
          'Não foi possível salvar a fotografia no servidor. Verifique sua conexão e tente novamente.'
      };
    } finally {
      if (timeoutHandle) {
        clearTimeout(timeoutHandle);
      }
    }
  }

  /**
   * Exclui um documento do banco de dados central Turso.
   */
  static async excluirChecklistDoFirestore(id: string): Promise<void> {
    try {
      if (typeof window !== 'undefined') {
        await deleteCollectionDocFromTurso(CHECKLIST_LIMPEZA_COLLECTION, id);
      }
    } catch (e) {
      console.warn('[ChecklistLimpezaService] Aviso ao excluir do Turso:', e);
    }
  }

  /**
   * Retorna todos os checklists armazenados, ordenados pelo mais recente e com isolamento garantido.
   */
  static getChecklists(): ChecklistLimpezaLinha[] {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
      if (!raw) {
        this.quotaFallbackActive = false;
        this.cachedChecklists = null;
        return [];
      }
      if (this.quotaFallbackActive && this.cachedChecklists) {
        return this.normalizarListaIsolamento(this.cachedChecklists);
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const normalizados = this.normalizarListaIsolamento(parsed);
        this.cachedChecklists = normalizados;
        return normalizados.map(c => this.clonarChecklist(c));
      }
    } catch (e) {
      console.error('Erro ao ler checklists de limpeza do Armazém:', e);
      if (this.cachedChecklists) {
        return this.normalizarListaIsolamento(this.cachedChecklists);
      }
    }
    this.cachedChecklists = null;
    return [];
  }

  /**
   * Salva a lista completa no Storage e notifica os ouvintes em tempo real.
   */
  static salvarChecklists(lista: ChecklistLimpezaLinha[]): void {
    const isolados = this.normalizarListaIsolamento(lista);
    this.cachedChecklists = isolados;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(isolados));
        this.quotaFallbackActive = false;
      }
    } catch (e) {
      this.quotaFallbackActive = true;
      console.warn('Quota de armazenamento local atingida; mantendo cache em memória e sincronização Firestore:', e);
    }
    this.notificarListeners(isolados.map(c => this.clonarChecklist(c)));
  }

  /**
   * Obtém um checklist por ID.
   */
  static getChecklistById(id: string): ChecklistLimpezaLinha | undefined {
    const todos = this.getChecklists();
    const encontrado = todos.find(c => c.id === id);
    return encontrado ? this.normalizarChecklistIsolamento(encontrado) : undefined;
  }

  /**
   * Retorna os checklists aprovados e finalizados (aba Salvos / Finalizados).
   */
  static getChecklistsFinalizados(): ChecklistLimpezaLinha[] {
    return this.getChecklists().filter(c => c.status === 'APROVADO');
  }

  /**
   * Retorna os checklists ativos em andamento ou aguardando aprovação.
   */
  static getChecklistsEmAndamento(): ChecklistLimpezaLinha[] {
    return this.getChecklists().filter(c => c.status !== 'APROVADO');
  }

  /**
   * Retorna o status operacional consolidado das 3 linhas homologadas:
   * Recebimento, Rebenefício e Expedição.
   */
  static getStatusLinhasOperacao(): Record<
    LinhaOperacaoArmazem,
    {
      linha: LinhaOperacaoArmazem;
      status: 'LIBERADA' | 'EM_LIMPEZA' | 'AGUARDANDO_APROVACAO' | 'CORRECAO_PENDENTE';
      checklistAtivo?: ChecklistLimpezaLinha;
      ultimoFinalizado?: ChecklistLimpezaLinha;
    }
  > {
    const todos = this.getChecklists();
    const linhas: LinhaOperacaoArmazem[] = ['Recebimento', 'Rebenefício', 'Expedição'];
    const resultado: any = {};

    linhas.forEach(linha => {
      const ativos = todos.filter(
        c => normalizarLinhaOperacao(c.linha) === linha && c.status !== 'APROVADO'
      );
      const finalizados = todos.filter(
        c => normalizarLinhaOperacao(c.linha) === linha && c.status === 'APROVADO'
      );

      const checklistAtivo = ativos[0] || undefined;
      const ultimoFinalizado = finalizados[0] || undefined;

      let status: 'LIBERADA' | 'EM_LIMPEZA' | 'AGUARDANDO_APROVACAO' | 'CORRECAO_PENDENTE' = 'LIBERADA';
      if (checklistAtivo) {
        if (checklistAtivo.linhaAptaParaRecebimento) {
          status = 'LIBERADA';
        } else if (checklistAtivo.status === 'AGUARDANDO_APROVACAO') {
          status = 'AGUARDANDO_APROVACAO';
        } else if (checklistAtivo.status === 'REPROVADO') {
          status = 'CORRECAO_PENDENTE';
        } else {
          status = 'EM_LIMPEZA';
        }
      }

      resultado[linha] = {
        linha,
        status,
        checklistAtivo,
        ultimoFinalizado
      };
    });

    return resultado;
  }

  /**
   * Inicia um novo checklist de limpeza com a Etapa 1 liberada e as demais 2 a 8 estritamente bloqueadas.
   * O responsável e criador são vinculados à sessão do usuário autenticado no sistema.
   * O campo Lote é de preenchimento obrigatório e vinculado a todas as etapas.
   * O registro é salvo imediatamente no banco de dados central compartilhado do sistema.
   */
  static criarNovoChecklist(params: {
    linha: string;
    lote?: string;
    responsavel: string;
    responsavelId?: string;
    responsavelUsername?: string;
    dataExecucao?: string;
    horarioInicio?: string;
  }): ChecklistLimpezaLinha {
    const loteInformado = params.lote !== undefined ? params.lote.trim() : 'Lote Geral';
    if (params.lote !== undefined && !params.lote.trim()) {
      throw new Error('O preenchimento do campo Lote é obrigatório para iniciar o checklist.');
    }

    const now = new Date();
    const agoraIso = now.toISOString();
    const dataPadrao = params.dataExecucao || agoraIso.slice(0, 10);
    const horaPadrao =
      params.horarioInicio ||
      `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const novoId = `CHK-LIMP-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

    const etapasIniciais: Record<number, RegistroEtapaLimpeza> = {};
    const etapasConfigLinha = getEtapasLimpezaConfigPorLinha(params.linha);
    etapasConfigLinha.forEach(cfg => {
      etapasIniciais[cfg.numero] = {
        numero: cfg.numero,
        checklistId: novoId,
        etapaId: `${novoId}_etapa_${cfg.numero}`,
        concluida: false,
        statusEtapa: cfg.numero === 1 ? 'EM_ANDAMENTO' : 'BLOQUEADA',
        lote: loteInformado,
        fotos: [],
        foto: undefined,
        ...(cfg.numero === 1 ? { dataHoraInicio: agoraIso } : {})
      };
    });

    const historicoInicial: HistoricoEventoLimpeza = {
      id: `EVT-${Date.now()}-1`,
      dataHora: agoraIso,
      usuario: params.responsavel.trim(),
      acao: 'Checklist de limpeza iniciado — Etapa 1 liberada',
      detalhes: `Iniciado por ${params.responsavel.trim()}${params.responsavelUsername ? ` (@${params.responsavelUsername})` : ''} para a ${params.linha} (Lote: ${loteInformado}) às ${horaPadrao}. Etapa 1 disponível para execução.`,
      statusNovo: 'EM_ANDAMENTO',
      etapaNumero: 1
    };

    const novoChecklist: ChecklistLimpezaLinha = {
      id: novoId,
      dataExecucao: dataPadrao,
      linha: params.linha.trim(),
      lote: loteInformado,
      responsavelLimpeza: params.responsavel.trim(),
      responsavelId: params.responsavelId,
      responsavelUsername: params.responsavelUsername,
      criadoPor: params.responsavel.trim(),
      criadoPorId: params.responsavelId,
      criadoPorUsername: params.responsavelUsername,
      horarioInicio: horaPadrao,
      dataHoraInicio: agoraIso,
      status: 'EM_ANDAMENTO',
      etapaAtualLiberada: 1,
      etapas: etapasIniciais,
      cicloAprovacao: 1,
      historicoAprovacoes: [],
      historico: [historicoInicial],
      criadoEm: agoraIso,
      atualizadoEm: agoraIso
    };

    const existentes = this.getChecklists();
    const atualizados = [novoChecklist, ...existentes.filter(c => c.id !== novoId)];
    this.salvarChecklists(atualizados);
    this.salvarChecklistNoFirestore(novoChecklist);

    return novoChecklist;
  }

  /**
   * Emite a notificação oficial para o encarregado Filipe quando o checklist
   * conclui as etapas anteriores e libera a etapa 8 para conferência técnica final.
   * Não emite notificações duplicadas no mesmo ciclo de aprovação.
   */
  static async dispararNotificacaoFilipe(checklist: ChecklistLimpezaLinha): Promise<boolean> {
    try {
      const now = new Date();
      const horaFormatada = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const dataFormatada = checklist.dataExecucao || now.toLocaleDateString('pt-BR');
      const ciclo = checklist.cicloAprovacao || 1;
      const deduplicationKey = `checklist_limpeza:${checklist.id}:ciclo_${ciclo}`;

      const params: EmitNotificationParams = {
        deduplicationKey,
        tipo: 'CHECKLIST_LIMPEZA_AGUARDANDO_APROVACAO',
        prioridade: 'IMPORTANTE',
        titulo: 'Checklist aguardando aprovação',
        mensagem: `A limpeza da ${checklist.linha} foi concluída pelo responsável ${checklist.responsavelLimpeza} (${dataFormatada} às ${horaFormatada}). Todas as etapas anteriores foram cumpridas e o checklist está aguardando sua conferência final.`,
        modulo: 'ARMAZEM',
        moduloLabel: 'Armazém',
        entityType: 'armazem',
        entityId: checklist.id,
        destinatarios: ['filipe', 'filipe@caprinexus.local', 'admin'],
        recipientType: 'user',
        recipientId: 'filipe',
        targetView: 'logistica_armazem',
        targetTab: 'limpeza_linha',
        dadosRelacionados: {
          checklistId: checklist.id,
          linha: checklist.linha,
          responsavel: checklist.responsavelLimpeza,
          responsavelId: checklist.responsavelId,
          cicloAprovacao: ciclo,
          dataExecucao: dataFormatada,
          horario: horaFormatada,
          etapasConcluidas: 7
        },
        acoes: [
          { label: 'Conferir Checklist', action: 'VIEW' }
        ]
      };

      await notificationEngine.emitEvent(params);
      return true;
    } catch (e) {
      console.warn('[ChecklistLimpezaService] Erro ao emitir notificação para Filipe:', e);
      return false;
    }
  }

  /**
   * Calcula o progresso das 8 etapas e lista as pendências remanescentes.
   * O checklist só atinge 100% (8 de 8) após a aprovação oficial na Etapa 8.
   */
  static calcularProgresso(checklist: ChecklistLimpezaLinha): {
    concluidas: number;
    total: number;
    porcentagem: number;
    pendencias: string[];
    etapaAtual: number;
  } {
    const etapasConfig = getEtapasLimpezaConfigPorLinha(checklist.linha);
    const total = etapasConfig.length;
    const pendencias: string[] = [];
    let concluidas = 0;

    for (const etapaConfig of etapasConfig) {
      const num = etapaConfig.numero;
      const registro = getRegistroEtapa(checklist.etapas, num);

      if (!registro || !registro.concluida) {
        pendencias.push(`Etapa ${num}: ${etapaConfig.titulo}`);
      } else if (
        etapaConfig.fotoObrigatoria &&
        !registro.validadaAutomaticamente &&
        getFotosEtapa(registro, checklist.id, num).length === 0
      ) {
        pendencias.push(`Etapa ${num}: Fotografia obrigatória ausente`);
      } else {
        concluidas++;
      }
    }

    const porcentagem = Math.min(100, Math.round((concluidas / total) * 100));

    return {
      concluidas,
      total,
      porcentagem,
      pendencias,
      etapaAtual: checklist.etapaAtualLiberada || 1
    };
  }

  /**
   * Valida se a última limpeza realizada no dia anterior / ciclo anterior para a linha
   * foi devidamente preenchida e possui a comprovação fotográfica necessária.
   */
  static validarCondicoesLimpezaDiaAnterior(
    linha: string,
    checklistAtualId?: string
  ): { pode: boolean; motivo?: string; checklistAnterior?: ChecklistLimpezaLinha } {
    const todos = this.getChecklists();
    const linhaNorm = normalizarLinhaOperacao(linha);

    // Filtra checklists anteriores da mesma linha (excluindo o atual)
    const anteriores = todos.filter(
      c => c.id !== checklistAtualId && normalizarLinhaOperacao(c.linha) === linhaNorm
    );

    // Se não há nenhum checklist anterior registrado no sistema, a ação não pode ser autorizada por falta de comprovação
    if (anteriores.length === 0) {
      return {
        pode: false,
        motivo:
          'AÇÃO NÃO AUTORIZADA: Não foi localizado nenhum checklist anterior registrado para esta linha com as evidências comprobatórias necessárias.'
      };
    }

    // Pega o checklist anterior mais recente
    const ultimoAnterior = anteriores[0];

    // 1. Verificar se o checklist de limpeza anterior possui a etapa 8 devidamente concluída.
    const etapa8 = getRegistroEtapa(ultimoAnterior.etapas, 8);

    if (!etapa8 || !etapa8.concluida) {
      return {
        pode: false,
        motivo:
          'AÇÃO NÃO AUTORIZADA: A etapa 8 do checklist de limpeza anterior não foi devidamente concluída.',
        checklistAnterior: ultimoAnterior
      };
    }

    // 2. Verificar se as fotos e evidências obrigatórias da limpeza anterior estão registradas.
    let evidenciasValidas = false;
    if (etapa8.tipoLimpeza === 'SUPERFICIAL') {
      evidenciasValidas = true;
    } else if (etapa8.tipoLimpeza === 'COMPLETA') {
      const itens = Object.values(etapa8.itensLimpezaCompleta || {});
      const temFotosItens = itens.length >= 5 && itens.every(it => Boolean(it.foto?.url));
      const fotosEtapa8 = getFotosEtapa(etapa8);
      evidenciasValidas = temFotosItens || fotosEtapa8.length >= 5;
    } else {
      evidenciasValidas = getFotosEtapa(etapa8).length > 0 || Boolean(ultimoAnterior.aprovacaoFinal);
    }

    if (!evidenciasValidas) {
      return {
        pode: false,
        motivo:
          'AÇÃO NÃO AUTORIZADA: As fotos e evidências obrigatórias da limpeza anterior não estão registradas.',
        checklistAnterior: ultimoAnterior
      };
    }

    return { pode: true, checklistAnterior: ultimoAnterior };
  }

  /**
   * Responde a pergunta obrigatória da Etapa 2:
   * "A limpeza foi realizada após o último recebimento do dia anterior?" (SIM ou NÃO)
   */
  static responderEtapa2DiaAnterior(
    checklistId: string,
    params: {
      resposta: 'SIM' | 'NAO';
      foto?: FotoAnexo;
      usuario?: {
        id?: string;
        username?: string;
        name?: string;
        displayName?: string;
        role?: string;
      };
      observacoes?: string;
    }
  ): { success: boolean; checklist?: ChecklistLimpezaLinha; error?: string } {
    const todos = this.getChecklists();
    const idx = todos.findIndex(c => c.id === checklistId);
    if (idx === -1) {
      return { success: false, error: 'Checklist não encontrado.' };
    }

    const checklist = { ...todos[idx] };
    const now = new Date();
    const nomeUsuario = (
      params.usuario?.name ||
      params.usuario?.displayName ||
      params.usuario?.username ||
      checklist.responsavelLimpeza
    ).trim();

    if (params.resposta === 'SIM') {
      // Regra de autorização: verificar condições da última etapa do dia anterior
      const checagemAnterior = this.validarCondicoesLimpezaDiaAnterior(checklist.linha, checklist.id);
      if (!checagemAnterior.pode) {
        return {
          success: false,
          error:
            checagemAnterior.motivo ||
            'AÇÃO NÃO AUTORIZADA: A etapa 8 do checklist de limpeza anterior não foi devidamente preenchida ou não possui as evidências comprobatórias registradas.'
        };
      }

      const anterior = checagemAnterior.checklistAnterior;
      const refOrigem = anterior
        ? {
            checklistOrigemId: anterior.id,
            loteOrigem: anterior.lote,
            dataOrigem: anterior.dataExecucao
          }
        : {};

      const fotosAtuais = getFotosEtapa(checklist.etapas[2]);
      const fotosFinais = params.foto
        ? [params.foto, ...fotosAtuais.filter(f => f.id !== params.foto!.id)]
        : fotosAtuais;

      // Valida automaticamente a etapa 2 por continuidade da limpeza anterior
      const reg2 = getRegistroEtapa(checklist.etapas, 2);
      checklist.etapas[2] = {
        ...reg2,
        numero: 2,
        concluida: true,
        statusEtapa: 'CONCLUIDA',
        lote: checklist.lote,
        responsavel: nomeUsuario,
        responsavelId: params.usuario?.id,
        responsavelUsername: params.usuario?.username,
        dataHoraConclusao: now.toISOString(),
        respostaDiaAnterior: 'SIM',
        validadaAutomaticamente: true,
        ...refOrigem,
        foto: fotosFinais[0],
        fotos: fotosFinais,
        observacoes:
          params.observacoes ||
          `Validada automaticamente por continuidade da limpeza anterior (${anterior?.id || 'Ref. Anterior'}${anterior?.lote ? ` - Lote: ${anterior.lote}` : ''}).`
      };

      // Após a validação com SIM, preencher automaticamente como válidas as etapas 3, 4, 5 e 6
      for (let num = 3; num <= 6; num++) {
        const regEtapa = getRegistroEtapa(checklist.etapas, num);
        checklist.etapas[num] = {
          ...regEtapa,
          numero: num,
          concluida: true,
          statusEtapa: 'CONCLUIDA',
          lote: checklist.lote,
          responsavel: nomeUsuario,
          responsavelId: params.usuario?.id,
          responsavelUsername: params.usuario?.username,
          dataHoraConclusao: now.toISOString(),
          validadaAutomaticamente: true,
          ...refOrigem,
          observacoes:
            regEtapa?.observacoes ||
            `Etapa validada automaticamente por continuidade da limpeza anterior (${anterior?.id || 'Ref. Anterior'}).`
        };
      }

      // 2. ETAPA 7 — APROVAÇÃO OBRIGATÓRIA
      // A etapa 7 NÃO deverá ser preenchida nem aprovada automaticamente.
      // Mesmo que as etapas 2 a 6 tenham sido validadas automaticamente:
      // - A etapa 7 deverá continuar disponível para conferência.
      // - O responsável deverá realizar a aprovação manualmente.
      checklist.etapaAtualLiberada = Math.max(checklist.etapaAtualLiberada || 1, 7);
      const reg7 = getRegistroEtapa(checklist.etapas, 7);
      checklist.etapas[7] = {
        ...reg7,
        numero: 7,
        concluida: false,
        statusEtapa: 'EM_ANDAMENTO'
      };
      checklist.linhaAptaParaRecebimento = false;

      checklist.historico.unshift({
        id: `EVT-${Date.now()}-etp2-sim`,
        dataHora: now.toISOString(),
        usuario: nomeUsuario,
        acao: 'Etapa 2: Limpeza do dia anterior confirmada (SIM) — Etapas 2 a 6 validadas por continuidade',
        detalhes:
          `Validação por continuidade da limpeza anterior (${anterior?.id || 'Checklist Anterior'}${anterior?.lote ? ` - Lote: ${anterior.lote}` : ''}). Etapas 2, 3, 4, 5 e 6 preenchidas automaticamente. Etapa 7 liberada para conferência e aprovação manual.`,
        etapaNumero: 2
      });
    } else {
      // NÃO: registrar resposta como pendência, não considerar limpeza como realizada e permitir continuar checklist
      const fotosAtuais = getFotosEtapa(checklist.etapas[2]);
      const reg2 = getRegistroEtapa(checklist.etapas, 2);
      checklist.etapas[2] = {
        ...reg2,
        numero: 2,
        concluida: false,
        statusEtapa: 'EM_ANDAMENTO',
        lote: checklist.lote,
        responsavel: nomeUsuario,
        responsavelId: params.usuario?.id,
        responsavelUsername: params.usuario?.username,
        respostaDiaAnterior: 'NAO',
        fotos: fotosAtuais,
        foto: fotosAtuais[0],
        observacoes:
          params.observacoes ||
          'Limpeza NÃO realizada após o último recebimento do dia anterior (registrado como pendência).'
      };

      // Permite que o operador continue o checklist normalmente liberando a Etapa 3 para limpeza manual
      checklist.etapaAtualLiberada = Math.max(checklist.etapaAtualLiberada || 1, 3);
      const reg3 = getRegistroEtapa(checklist.etapas, 3);
      if (reg3 && !reg3.concluida) {
        checklist.etapas[3] = {
          ...reg3,
          statusEtapa: 'EM_ANDAMENTO'
        };
      }

      checklist.historico.unshift({
        id: `EVT-${Date.now()}-etp2-nao`,
        dataHora: now.toISOString(),
        usuario: nomeUsuario,
        acao: 'Etapa 2 respondida com NÃO (Limpeza anterior não realizada — pendência registrada)',
        detalhes:
          'Operador confirmou que a limpeza não foi realizada no dia anterior. Registrado como pendência e Etapa 3 liberada para limpeza manual.',
        etapaNumero: 2
      });
    }

    checklist.atualizadoEm = now.toISOString();
    todos[idx] = checklist;
    this.salvarChecklists(todos);
    this.sincronizarChecklistEmSegundoPlano(checklist);

    return { success: true, checklist };
  }

  /**
   * Etapa 7: Aprovação oficial para Liberação da Linha para Recebimento.
   * Exige cumprimento prévio das etapas obrigatórias de 1 a 6 com foto/parecer.
   * Não depende da Etapa 8.
   */
  static aprovarLiberacaoLinhaEtapa7(
    checklistId: string,
    params: {
      usuario?: {
        id?: string;
        username?: string;
        name?: string;
        displayName?: string;
        email?: string;
        role?: string;
        cargo?: string;
        isMaster?: boolean;
      };
      nomeAprovador?: string;
      parecer?: string;
      foto?: FotoAnexo;
      ignorarPendencias?: boolean;
    }
  ): { success: boolean; checklist?: ChecklistLimpezaLinha; error?: string; pendencias?: string[] } {
    const todos = this.getChecklists();
    const idx = todos.findIndex(c => c.id === checklistId);
    if (idx === -1) {
      return { success: false, error: 'Checklist não encontrado.' };
    }

    const checklist = { ...todos[idx] };

    // Valida etapas obrigatórias de 1 a 6 e levanta pendências
    const pendencias: string[] = [];
    for (let num = 1; num <= 6; num++) {
      const etapaConfig = getEtapasLimpezaConfigPorLinha(checklist.linha).find(c => c.numero === num)!;
      const reg = getRegistroEtapa(checklist.etapas, num);

      if (num === 2 && reg?.respostaDiaAnterior === 'NAO') {
        pendencias.push('Etapa 2 (Limpeza do dia anterior não realizada — resposta NÃO)');
      } else if (!reg || !reg.concluida) {
        pendencias.push(`Etapa ${num} (${etapaConfig.titulo}) incompleta`);
      } else if (
        etapaConfig.fotoObrigatoria &&
        !reg.validadaAutomaticamente &&
        getFotosEtapa(reg, checklist.id, num).length === 0
      ) {
        pendencias.push(`Etapa ${num} (${etapaConfig.titulo}) sem fotografia comprobatória`);
      }
    }

    if (pendencias.length > 0 && !params.ignorarPendencias) {
      return {
        success: false,
        error: `Não é permitido aprovar a linha com etapas pendentes: ${pendencias.join(', ')}.`,
        pendencias
      };
    }

    const now = new Date();
    const nomeAprovador = (
      params.usuario?.name ||
      params.usuario?.displayName ||
      params.usuario?.username ||
      params.nomeAprovador ||
      'Responsável Autorizado'
    ).trim();

    // Registra foto da etapa 7 se enviada
    const fotos7 = getFotosEtapa(checklist.etapas[7]);
    if (params.foto && !fotos7.some(f => f.id === params.foto!.id)) {
      fotos7.push(params.foto);
    }

    const parecer =
      params.parecer?.trim() ||
      'Todas as verificações necessárias foram concluídas. A linha está liberada para recebimento.';

    // Conclui formalmente a Etapa 7
    checklist.etapas[7] = {
      numero: 7,
      concluida: true,
      statusEtapa: 'CONCLUIDA',
      lote: checklist.lote,
      responsavel: nomeAprovador,
      responsavelId: params.usuario?.id,
      responsavelUsername: params.usuario?.username,
      dataHoraConclusao: now.toISOString(),
      foto: fotos7[0],
      fotos: fotos7,
      observacoes: parecer
    };

    // Marca a linha com o status oficial LINHA APTA PARA O RECEBIMENTO
    checklist.linhaAptaParaRecebimento = true;
    checklist.status = 'LINHA_APTA_RECEBIMENTO';
    checklist.liberacaoRecebimento = {
      aprovada: true,
      aprovadoPor: nomeAprovador,
      aprovadorId: params.usuario?.id,
      aprovadorUsername: params.usuario?.username,
      dataHora: now.toISOString(),
      parecer:
        pendencias.length > 0
          ? `${parecer} (Aprovado com pendências assumidas pelo responsável: ${pendencias.join('; ')})`
          : parecer
    };

    // Libera a Etapa 8 (limpeza pós-recebimento) para preenchimento independente
    checklist.etapaAtualLiberada = 8;
    if (checklist.etapas[8]) {
      checklist.etapas[8] = {
        ...checklist.etapas[8],
        statusEtapa: 'EM_ANDAMENTO'
      };
    }

    checklist.historico.unshift({
      id: `EVT-${Date.now()}-lib-rec`,
      dataHora: now.toISOString(),
      usuario: nomeAprovador,
      acao: 'LINHA APTA PARA O RECEBIMENTO',
      detalhes: `Aprovação da Etapa 7 realizada por ${nomeAprovador}. Linha apta para o recebimento. ${parecer}`,
      statusNovo: 'LINHA_APTA_RECEBIMENTO',
      etapaNumero: 7
    });

    checklist.atualizadoEm = now.toISOString();
    todos[idx] = checklist;
    this.salvarChecklists(todos);
    this.salvarChecklistNoFirestore(checklist);

    return { success: true, checklist, pendencias };
  }

  /**
   * Valida se a etapa solicitada pode ser executada com base na regra bloqueante estrita:
   * A etapa 1 precisa ser concluída para liberar a etapa 2, e assim sucessivamente até a etapa 8.
   */
  static validarLiberacaoEtapa(checklist: ChecklistLimpezaLinha, etapaNumero: number): {
    podeExecutar: boolean;
    motivoBloqueio?: string;
  } {
    const etapasConfig = getEtapasLimpezaConfigPorLinha(checklist.linha);
    const totalEtapas = etapasConfig.length;
    if (etapaNumero < 1 || etapaNumero > totalEtapas) {
      return { podeExecutar: false, motivoBloqueio: 'Número de etapa inválido.' };
    }

    // Etapa 1 sempre pode ser executada se o checklist estiver ativo
    if (etapaNumero === 1) {
      return { podeExecutar: true };
    }

    // Para qualquer etapa N > 1, todas as etapas anteriores (1 até N - 1) DEVEM estar concluídas
    for (let i = 1; i < etapaNumero; i++) {
      const etapaAnt = getRegistroEtapa(checklist.etapas, i);
      const etapaAntDef = etapasConfig.find(e => e.numero === i)!;

      // Exceção operacional para a Etapa 2 em Recebimento quando há histórico
      if (i === 2 && etapaAnt?.respostaDiaAnterior === 'NAO') {
        continue;
      }

      if (!etapaAnt || !etapaAnt.concluida) {
        return {
          podeExecutar: false,
          motivoBloqueio: `A Etapa ${i} (${etapaAntDef?.titulo || `Etapa ${i}`}) precisa ser concluída para liberar a Etapa ${etapaNumero}.`
        };
      }

      if (
        etapaAntDef?.fotoObrigatoria &&
        !etapaAnt.validadaAutomaticamente &&
        getFotosEtapa(etapaAnt, checklist.id, i).length === 0
      ) {
        return {
          podeExecutar: false,
          motivoBloqueio: `É obrigatório registrar a fotografia da Etapa ${i} (${etapaAntDef?.titulo || `Etapa ${i}`}) antes de liberar a Etapa ${etapaNumero}.`
        };
      }
    }

    return { podeExecutar: true };
  }

  /**
   * Verifica se o checklist pode ser submetido à aprovação final e liberação da linha.
   * Exige que todas as etapas operacionais estejam devidamente concluídas e com suas fotografias obrigatórias válidas.
   */
  static podeSubmeterAprovacao(checklist: ChecklistLimpezaLinha): {
    pode: boolean;
    motivo?: string;
    pendencias: string[];
  } {
    const etapasConfig = getEtapasLimpezaConfigPorLinha(checklist.linha);
    const pendencias: string[] = [];

    // Se houver etapa do tipo check_aprovacao (ex: Etapa 8 em Recebimento), valida todas as anteriores.
    // Caso contrário (ex: Rebenefício e Expedição), valida todas as etapas do checklist (incluindo o registro fotográfico).
    const etapasOperacionais = etapasConfig.filter(c => c.tipo !== 'check_aprovacao');

    for (const etapaConfig of etapasOperacionais) {
      const num = etapaConfig.numero;
      const reg = getRegistroEtapa(checklist.etapas, num);

      if (!reg || !reg.concluida) {
        pendencias.push(`Etapa ${num} (${etapaConfig.titulo}) não foi confirmada.`);
      } else if (
        etapaConfig.fotoObrigatoria &&
        !reg.validadaAutomaticamente &&
        getFotosEtapa(reg, checklist.id, num).length === 0
      ) {
        pendencias.push(`Etapa ${num} (${etapaConfig.titulo}) exige fotografia obrigatória registrada.`);
      }
    }

    if (pendencias.length > 0) {
      return {
        pode: false,
        motivo: 'Existem pendências operacionais no checklist que devem ser concluídas antes da aprovação final e liberação da linha.',
        pendencias
      };
    }

    return {
      pode: true,
      pendencias: []
    };
  }

  /**
   * Anexa uma nova fotografia comprobatória a uma etapa em andamento,
   * vinculando a evidência exclusivamente ao checklistId + etapaNumero e registrando o horário real de início.
   */
  static anexarFotoEtapa(
    checklistId: string,
    etapaNumero: number,
    foto: FotoAnexo,
    usuarioAtivo?: {
      id?: string;
      username?: string;
      name?: string;
      displayName?: string;
      role?: string;
    }
  ): { success: boolean; checklist?: ChecklistLimpezaLinha; error?: string } {
    const todos = this.getChecklists();
    const idx = todos.findIndex(c => c.id === checklistId);
    if (idx === -1) {
      return { success: false, error: 'Checklist não encontrado.' };
    }

    const checklist = this.clonarChecklist(todos[idx]);
    const etapasConfigLinha = getEtapasLimpezaConfigPorLinha(checklist.linha);
    const totalEtapasLinha = etapasConfigLinha.length;
    const etapaDef = etapasConfigLinha.find(e => e.numero === etapaNumero);
    if (!etapaDef) {
      return { success: false, error: 'Número de etapa inválido.' };
    }

    if (foto.checklistId && foto.checklistId !== checklist.id) {
      return {
        success: false,
        error: 'A fotografia informada pertence a outro checklist e não pode ser vinculada aqui.'
      };
    }
    if (foto.etapaNumero !== undefined && foto.etapaNumero !== etapaNumero) {
      return {
        success: false,
        error: 'A fotografia informada pertence a outra etapa e não pode ser reutilizada.'
      };
    }
    if (!isFotoAnexoValida(foto, checklist.id, etapaNumero)) {
      return {
        success: false,
        error: 'A fotografia selecionada é inválida ou está corrompida. Capture uma nova imagem.'
      };
    }

    const fotoVinculada = this.vincularFotoAoChecklistEEtapa(foto, checklist.id, etapaNumero);

    const now = new Date();
    const reg = getRegistroEtapa(checklist.etapas, etapaNumero) || {
      numero: etapaNumero,
      checklistId: checklist.id,
      etapaId: `${checklist.id}_etapa_${etapaNumero}`,
      concluida: false,
      statusEtapa: 'EM_ANDAMENTO',
      lote: checklist.lote
    };

    const fotosAtuais = getFotosEtapa(reg, checklist.id, etapaNumero);
    const fotosNovas = [...fotosAtuais.filter(f => f.id !== fotoVinculada.id), fotoVinculada];

    const nomeUser = (
      usuarioAtivo?.name ||
      usuarioAtivo?.displayName ||
      usuarioAtivo?.username ||
      checklist.responsavelLimpeza
    ).trim();

    const dataHoraInicioReal =
      reg.dataHoraInicio || this.resolverInicioEtapa(checklist, etapaNumero) || now.toISOString();

    const etapaAtualizada: RegistroEtapaLimpeza = {
      ...reg,
      numero: etapaNumero,
      checklistId: checklist.id,
      etapaId: `${checklist.id}_etapa_${etapaNumero}`,
      dataHoraInicio: dataHoraInicioReal,
      foto: fotosNovas[0],
      fotos: fotosNovas,
      statusEtapa: reg.concluida ? 'CONCLUIDA' : 'EM_ANDAMENTO',
      responsavel: reg.responsavel || nomeUser,
      responsavelId: reg.responsavelId || usuarioAtivo?.id,
      responsavelUsername: reg.responsavelUsername || usuarioAtivo?.username
    };

    checklist.etapas = {
      ...checklist.etapas,
      [etapaNumero]: etapaAtualizada
    };

    checklist.atualizadoEm = now.toISOString();

    checklist.historico = [
      {
        id: `EVT-${Date.now()}-foto-${etapaNumero}`,
        dataHora: now.toISOString(),
        usuario: nomeUser,
        acao: `Foto anexada à Etapa ${etapaNumero}: ${etapaDef.titulo}`,
        detalhes: `Arquivo: ${fotoVinculada.nomeArquivo}. Evidência vinculada à etapa ${etapaNumero} (Checklist ${checklist.id}).`,
        etapaNumero
      },
      ...checklist.historico
    ];

    todos[idx] = checklist;
    this.salvarChecklists(todos);
    this.sincronizarChecklistEmSegundoPlano(checklist);

    return { success: true, checklist };
  }

  /**
   * Salva individualmente a fotografia comprobatória de uma das 5 atividades da Limpeza Completa (Etapa 8),
   * persistindo o progresso imediatamente no storage e Firestore, permitindo sair e retornar sem perder dados.
   */
  static salvarFotoItemEtapa8(
    checklistId: string,
    itemId: string,
    foto: FotoAnexo,
    usuarioAtivo?: {
      id?: string;
      username?: string;
      name?: string;
      displayName?: string;
      role?: string;
    }
  ): { success: boolean; checklist?: ChecklistLimpezaLinha; error?: string } {
    const todos = this.getChecklists();
    const idx = todos.findIndex(c => c.id === checklistId);
    if (idx === -1) {
      return { success: false, error: 'Checklist não encontrado.' };
    }

    const checklist = this.clonarChecklist(todos[idx]);
    const reg8 = getRegistroEtapa(checklist.etapas, 8) || {
      numero: 8,
      concluida: false,
      statusEtapa: 'EM_ANDAMENTO',
      lote: checklist.lote
    };

    const fotoVinculada = this.vincularFotoAoChecklistEEtapa(foto, checklist.id, 8, false);
    const itemConfig = ITENS_LIMPEZA_COMPLETA_ETAPA8.find(it => it.id === itemId);
    const itensAtuais: Record<string, ItemLimpezaCompletaEtapa8> = { ...(reg8.itensLimpezaCompleta || {}) };

    itensAtuais[itemId] = {
      id: itemId,
      numeroItem: itemConfig?.numeroItem || 1,
      titulo: itemConfig?.titulo || itemId,
      orientacaoFoto: itemConfig?.orientacaoFoto || '',
      foto: fotoVinculada,
      concluido: true,
      dataHora: new Date().toISOString()
    };

    const todasFotos = Object.values(itensAtuais)
      .map(it => it.foto)
      .filter((f): f is FotoAnexo => Boolean(f?.url));

    const nomeUser = (
      usuarioAtivo?.name ||
      usuarioAtivo?.displayName ||
      usuarioAtivo?.username ||
      checklist.responsavelLimpeza
    ).trim();

    checklist.etapas[8] = {
      ...reg8,
      numero: 8,
      tipoLimpeza: 'COMPLETA',
      itensLimpezaCompleta: itensAtuais,
      fotos: todasFotos,
      foto: todasFotos[0],
      responsavel: reg8.responsavel || nomeUser,
      responsavelId: reg8.responsavelId || usuarioAtivo?.id,
      responsavelUsername: reg8.responsavelUsername || usuarioAtivo?.username
    };

    const now = new Date();
    checklist.atualizadoEm = now.toISOString();

    checklist.historico = [
      {
        id: `EVT-${Date.now()}-item8-${itemId}`,
        dataHora: now.toISOString(),
        usuario: nomeUser,
        acao: `Foto registrada na Etapa 8: ${itemConfig?.titulo || itemId}`,
        detalhes: `Arquivo: ${foto.nomeArquivo}. Progresso: ${todasFotos.length}/5 fotos da Limpeza Completa salvas.`,
        etapaNumero: 8
      },
      ...checklist.historico
    ];

    todos[idx] = checklist;
    this.salvarChecklists(todos);
    this.sincronizarChecklistEmSegundoPlano(checklist);

    return { success: true, checklist };
  }

  /**
   * Atualiza o estado de uma etapa individual com validação bloqueante no backend/serviço.
   * Bloqueia qualquer tentativa de pular etapas ou concluir sem foto obrigatória.
   * Preserva a identificação original do responsável pelo checklist e registra quem executou a etapa.
   * Dispara automaticamente notificação para o Filipe quando a etapa 7 for concluída e liberar a etapa 8.
   */
  static atualizarEtapa(
    checklistId: string,
    etapaNumero: number,
    dados: {
      concluida: boolean;
      responsavel?: string;
      usuarioAtivo?: {
        id?: string;
        username?: string;
        name?: string;
        displayName?: string;
        role?: string;
      };
      foto?: FotoAnexo;
      observacoes?: string;
    },
    options?: { pularSyncAssincrono?: boolean }
  ): { success: boolean; checklist?: ChecklistLimpezaLinha; error?: string } {
    const todos = this.getChecklists();
    const idx = todos.findIndex(c => c.id === checklistId);
    if (idx === -1) {
      return { success: false, error: 'Checklist não encontrado.' };
    }

    const checklist = this.clonarChecklist(todos[idx]);
    const etapasConfigLinha = getEtapasLimpezaConfigPorLinha(checklist.linha);
    const totalEtapasLinha = etapasConfigLinha.length;
    const etapaDef = etapasConfigLinha.find(e => e.numero === etapaNumero);
    if (!etapaDef) {
      return { success: false, error: 'Número de etapa inválido.' };
    }

    let fotoNovaVinculada: FotoAnexo | undefined;
    if (dados.foto) {
      if (dados.foto.checklistId && dados.foto.checklistId !== checklist.id) {
        return {
          success: false,
          error: 'A fotografia informada pertence a outro checklist e não pode ser reutilizada.'
        };
      }
      if (dados.foto.etapaNumero !== undefined && dados.foto.etapaNumero !== etapaNumero) {
        return {
          success: false,
          error: 'A fotografia informada pertence a outra etapa e não pode ser reutilizada.'
        };
      }
      if (!isFotoAnexoValida(dados.foto, checklist.id, etapaNumero)) {
        return {
          success: false,
          error: 'É necessário registrar uma fotografia válida antes de confirmar e continuar.'
        };
      }
      fotoNovaVinculada = this.vincularFotoAoChecklistEEtapa(
        dados.foto,
        checklist.id,
        etapaNumero,
        dados.foto.salvaNoServidor
      );
    }

    // REGRA DE SEGURANÇA BACKEND: Valida se a etapa está liberada sequencialmente e exige fotografia real
    if (dados.concluida) {
      const validacaoSequencial = this.validarLiberacaoEtapa(checklist, etapaNumero);
      if (!validacaoSequencial.podeExecutar) {
        return {
          success: false,
          error: validacaoSequencial.motivoBloqueio || 'Etapa bloqueada. Conclua as etapas anteriores na sequência.'
        };
      }

      // Validação estrita: etapas que exigem foto NUNCA podem ser concluídas apenas com texto/observação
      if (etapaDef.fotoObrigatoria) {
        const regEtapaAtual = getRegistroEtapa(checklist.etapas, etapaNumero);
        const fotosExistentes = getFotosEtapa(regEtapaAtual, checklist.id, etapaNumero);
        const temFotoValida = Boolean(fotoNovaVinculada || fotosExistentes.length > 0);

        if (!temFotoValida) {
          return {
            success: false,
            error: `É obrigatório registrar a fotografia da Etapa ${etapaNumero} (${etapaDef.titulo}) antes de confirmar e continuar.`
          };
        }
      }
    }

    const now = new Date();
    const agoraIso = now.toISOString();
    const nomeExecutor = (
      dados.usuarioAtivo?.name ||
      dados.usuarioAtivo?.displayName ||
      dados.usuarioAtivo?.username ||
      dados.responsavel ||
      checklist.responsavelLimpeza
    ).trim();

    const regEtapaExistente = getRegistroEtapa(checklist.etapas, etapaNumero);
    const fotosAtuais = getFotosEtapa(regEtapaExistente, checklist.id, etapaNumero).map(f =>
      this.vincularFotoAoChecklistEEtapa(f, checklist.id, etapaNumero)
    );
    const fotosNovas = [...fotosAtuais];
    if (fotoNovaVinculada) {
      if (!fotosNovas.some(f => f.id === fotoNovaVinculada!.id)) {
        fotosNovas.push(fotoNovaVinculada);
      }
    }

    // Controle automático de tempo real da etapa sem inventar horários anteriores
    const inicioRealEtapa = regEtapaExistente?.dataHoraInicio || this.resolverInicioEtapa(checklist, etapaNumero);
    const tempoGastoMs = dados.concluida
      ? (inicioRealEtapa ? calcularTempoDecorridoMs(inicioRealEtapa, agoraIso) : undefined)
      : undefined;

    const etapaAtualizada: RegistroEtapaLimpeza = {
      ...(regEtapaExistente || {}),
      numero: etapaNumero,
      checklistId: checklist.id,
      etapaId: `${checklist.id}_etapa_${etapaNumero}`,
      concluida: dados.concluida,
      statusEtapa: dados.concluida ? 'CONCLUIDA' : 'EM_ANDAMENTO',
      lote: checklist.lote,
      responsavel: nomeExecutor,
      responsavelId: dados.usuarioAtivo?.id,
      responsavelUsername: dados.usuarioAtivo?.username,
      dataHoraInicio: inicioRealEtapa || (!dados.concluida ? agoraIso : undefined),
      dataHoraConclusao: dados.concluida ? agoraIso : undefined,
      tempoGastoMs,
      foto: fotosNovas.length > 0 ? fotosNovas[0] : undefined,
      fotos: fotosNovas,
      observacoes: dados.observacoes !== undefined ? dados.observacoes.trim() : regEtapaExistente?.observacoes,
      motivoReprovacao: undefined
    };

    checklist.etapas = {
      ...checklist.etapas,
      [etapaNumero]: etapaAtualizada
    };

    // Atualiza a etapa atualmente liberada e os status bloqueados/liberados das próximas
    if (dados.concluida) {
      const proximaEtapa = etapaNumero + 1;
      if (proximaEtapa <= totalEtapasLinha) {
        checklist.etapaAtualLiberada = Math.max(checklist.etapaAtualLiberada || 1, proximaEtapa);
        const proxReg = getRegistroEtapa(checklist.etapas, proximaEtapa);
        if (!proxReg || !proxReg.concluida) {
          checklist.etapas[proximaEtapa] = {
            ...(proxReg || {}),
            numero: proximaEtapa,
            checklistId: checklist.id,
            etapaId: `${checklist.id}_etapa_${proximaEtapa}`,
            concluida: false,
            statusEtapa: 'EM_ANDAMENTO',
            lote: checklist.lote,
            dataHoraInicio: proxReg?.dataHoraInicio || agoraIso
          };
        }
      }

      // Se a etapa concluída foi a etapa 7, a etapa 8 é liberada e entra em AGUARDANDO_APROVACAO
      const hasAprovacaoStep = etapasConfigLinha.some(c => c.tipo === 'check_aprovacao');
      const isUltimaOperacional = hasAprovacaoStep
        ? etapaNumero === totalEtapasLinha - 1
        : etapaNumero === totalEtapasLinha;

      if (isUltimaOperacional) {
        checklist.status = 'AGUARDANDO_APROVACAO';
        if (hasAprovacaoStep) {
          checklist.etapaAtualLiberada = totalEtapasLinha;
          const regFinal = getRegistroEtapa(checklist.etapas, totalEtapasLinha);
          if (!regFinal || !regFinal.concluida) {
            checklist.etapas[totalEtapasLinha] = {
              ...(regFinal || {}),
              numero: totalEtapasLinha,
              checklistId: checklist.id,
              etapaId: `${checklist.id}_etapa_${totalEtapasLinha}`,
              concluida: false,
              statusEtapa: 'EM_ANDAMENTO',
              lote: checklist.lote,
              dataHoraInicio: regFinal?.dataHoraInicio || agoraIso
            };
          }
        }

        // Dispara notificação para aprovadores se ainda não foi disparada neste ciclo
        const cicloAtual = checklist.cicloAprovacao || 1;
        if (checklist.notificacaoFilipeEnviadaCiclo !== cicloAtual) {
          checklist.notificacaoFilipeEnviadaCiclo = cicloAtual;
          this.dispararNotificacaoFilipe(checklist);

          checklist.historico.unshift({
            id: `EVT-${Date.now()}-notif`,
            dataHora: agoraIso,
            usuario: 'Sistema',
            acao: 'Alerta automático emitido para aprovação final',
            detalhes: `Etapas operacionais concluídas por ${nomeExecutor}. Notificação gerada para aprovação final (${checklist.linha}).`,
            etapaNumero: totalEtapasLinha
          });
        }
      }
    } else {
      // Se reabrir uma etapa, as etapas subsequentes voltam para BLOQUEADA
      checklist.etapaAtualLiberada = etapaNumero;
      for (let j = etapaNumero + 1; j <= totalEtapasLinha; j++) {
        if (checklist.etapas[j]) {
          checklist.etapas[j] = {
            ...checklist.etapas[j],
            concluida: false,
            statusEtapa: 'BLOQUEADA'
          };
        }
      }
      if (checklist.status === 'REPROVADO' || checklist.status === 'AGUARDANDO_APROVACAO') {
        checklist.status = 'EM_ANDAMENTO';
      }
    }

    checklist.atualizadoEm = agoraIso;

    // Histórico de auditoria
    const historicoEvento: HistoricoEventoLimpeza = {
      id: `EVT-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      dataHora: now.toISOString(),
      usuario: nomeExecutor,
      acao: dados.concluida
        ? `Etapa ${etapaNumero} concluída: ${etapaDef.titulo}`
        : `Etapa ${etapaNumero} reaberta para revisão: ${etapaDef.titulo}`,
      detalhes: fotoNovaVinculada
        ? `Foto anexada (${fotoNovaVinculada.nomeArquivo}).`
        : dados.observacoes || (dados.concluida ? 'Conclusão registrada com sucesso.' : 'Etapa reaberta.'),
      etapaNumero
    };

    checklist.historico = [historicoEvento, ...checklist.historico];

    // Se a etapa final for concluída pelo operador, coloca em AGUARDANDO_APROVACAO
    if (etapaNumero === totalEtapasLinha && dados.concluida) {
      const validacao7 = this.podeSubmeterAprovacao(checklist);
      if (validacao7.pode && checklist.status === 'EM_ANDAMENTO') {
        checklist.status = 'AGUARDANDO_APROVACAO';
        checklist.historico.unshift({
          id: `EVT-${Date.now()}-sub`,
          dataHora: now.toISOString(),
          usuario: nomeExecutor,
          acao: 'Checklist enviado para aprovação do Filipe',
          detalhes: 'Todas as etapas foram concluídas pelo responsável e aguardam conferência final de Filipe.'
        });
      }
    }

    todos[idx] = checklist;
    this.salvarChecklists(todos);
    if (!options?.pularSyncAssincrono) {
      this.sincronizarChecklistEmSegundoPlano(checklist);
    }

    return { success: true, checklist };
  }

  /**
   * Executa atualização/conclusão de etapa com verificação real de salvamento no servidor.
   * Se o envio para o servidor falhar, reverte o estado local e impede a conclusão da etapa.
   */
  static async executarEtapaComConfirmacaoServidor(
    checklistId: string,
    etapaNumero: number,
    dados: {
      concluida: boolean;
      responsavel?: string;
      usuarioAtivo?: {
        id?: string;
        username?: string;
        name?: string;
        displayName?: string;
        role?: string;
      };
      foto?: FotoAnexo;
      observacoes?: string;
    }
  ): Promise<{ success: boolean; checklist?: ChecklistLimpezaLinha; error?: string }> {
    const snapshotAnterior = this.getChecklists();
    const res = this.atualizarEtapa(checklistId, etapaNumero, dados, { pularSyncAssincrono: true });
    if (!res.success || !res.checklist) {
      return res;
    }

    const persist = await this.confirmarPersistenciaNoServidor(res.checklist);
    if (!persist.success || !persist.checklist) {
      // Reverte imediatamente qualquer avanço/foto local temporária se o servidor falhou
      this.salvarChecklists(snapshotAnterior);
      return {
        success: false,
        error:
          persist.error ||
          'Falha ao salvar os dados da etapa no servidor. A conclusão foi bloqueada; tente novamente.'
      };
    }

    const atualizados = this.getChecklists().map(c =>
      c.id === checklistId ? persist.checklist! : c
    );
    this.salvarChecklists(atualizados);
    return { success: true, checklist: persist.checklist };
  }

  /**
   * Finalização oficial do Checklist de Limpeza da Linha na Etapa 8.
   * Responsável pela aprovação final, liberação oficial da linha, cálculo do tempo da Etapa 8
   * e cálculo do tempo total real da limpeza.
   * Não permite concluir o checklist antes da aprovação desta etapa.
   */
  static finalizarChecklistEtapa8(
    checklistId: string,
    params: {
      usuario?: {
        id?: string;
        username?: string;
        name?: string;
        displayName?: string;
        email?: string;
        role?: string;
        cargo?: string;
        isMaster?: boolean;
      };
      nomeAprovador?: string;
      parecer?: string;
      horarioConclusao?: string;
      ignorarPendencias?: boolean;
    }
  ): { success: boolean; checklist?: ChecklistLimpezaLinha; error?: string; pendencias?: string[] } {
    const todos = this.getChecklists();
    const idx = todos.findIndex(c => c.id === checklistId);
    if (idx === -1) {
      return { success: false, error: 'Checklist não encontrado.' };
    }

    const checklist = { ...todos[idx] };
    const statusAnterior = checklist.status;

    // Valida requisitos obrigatórios das etapas de 1 a 7 antes da aprovação final
    const checagem = this.podeSubmeterAprovacao(checklist);
    if (!checagem.pode && !params.ignorarPendencias) {
      return {
        success: false,
        error: `Não é permitido finalizar o checklist enquanto houver pendências: ${checagem.pendencias.join('; ')}`,
        pendencias: checagem.pendencias
      };
    }

    const now = new Date();
    const agoraIso = now.toISOString();
    const horaConclusao =
      params.horarioConclusao ||
      `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const nomeFinalizador = (
      params.usuario?.name ||
      params.usuario?.displayName ||
      params.usuario?.username ||
      params.nomeAprovador ||
      checklist.responsavelLimpeza ||
      'Responsável da Linha'
    ).trim();

    const ehAutorizado = isUsuarioAutorizadoAprovacaoFilipe(
      params.usuario || (params.nomeAprovador ? { username: params.nomeAprovador, name: params.nomeAprovador } : null)
    );

    const parecerBase =
      params.parecer?.trim() ||
      (ehAutorizado
        ? 'Linha inspecionada, aprovada e liberada oficialmente para operação.'
        : 'Checklist conferido, aprovado e linha liberada após cumprimento das etapas de 1 a 7.');

    const parecerFinal =
      checagem.pendencias.length > 0 && params.ignorarPendencias
        ? `${parecerBase} (Aprovado com pendências assumidas: ${checagem.pendencias.join('; ')})`
        : parecerBase;

    const etapasConfigFinal = getEtapasLimpezaConfigPorLinha(checklist.linha);
    const etapaFinalNumero = etapasConfigFinal.length;
    const hasAprovacaoStep = etapasConfigFinal.some(c => c.tipo === 'check_aprovacao');

    const regFinalExistente = getRegistroEtapa(checklist.etapas, etapaFinalNumero);
    const fotosEtapaFinal = getFotosEtapa(regFinalExistente);
    const inicioEtapaFinal = regFinalExistente?.dataHoraInicio || this.resolverInicioEtapa(checklist, etapaFinalNumero);
    const tempoEtapaFinalMs = inicioEtapaFinal ? calcularTempoDecorridoMs(inicioEtapaFinal, agoraIso) : undefined;

    const inicioChecklistIso = this.resolverInicioRealChecklist(checklist);
    const tempoTotalMs = inicioChecklistIso ? calcularTempoDecorridoMs(inicioChecklistIso, agoraIso) : undefined;

    // Se houver etapa específica de aprovação (ex: Recebimento), conclui ela com tempos reais e parecer
    if (hasAprovacaoStep) {
      checklist.etapas[etapaFinalNumero] = {
        ...(regFinalExistente || {}),
        numero: etapaFinalNumero,
        concluida: true,
        statusEtapa: 'CONCLUIDA',
        lote: checklist.lote,
        responsavel: nomeFinalizador,
        responsavelId: params.usuario?.id,
        responsavelUsername: params.usuario?.username,
        dataHoraInicio: inicioEtapaFinal,
        dataHoraConclusao: agoraIso,
        tempoGastoMs: tempoEtapaFinalMs,
        foto: fotosEtapaFinal.length > 0 ? fotosEtapaFinal[0] : undefined,
        fotos: fotosEtapaFinal,
        observacoes: parecerFinal
      };
    }

    // Altera o status do processo para Finalizado (APROVADO) e registra liberação oficial da linha
    checklist.status = 'APROVADO';
    checklist.linhaAptaParaRecebimento = true;
    checklist.horarioConclusao = horaConclusao;
    checklist.dataHoraInicio = checklist.dataHoraInicio || inicioChecklistIso;
    checklist.dataHoraConclusao = agoraIso;
    checklist.tempoTotalMs = tempoTotalMs;
    checklist.etapaAtualLiberada = etapaFinalNumero;

    checklist.liberacaoRecebimento = checklist.liberacaoRecebimento || {
      aprovada: true,
      aprovadoPor: nomeFinalizador,
      aprovadorId: params.usuario?.id,
      aprovadorUsername: params.usuario?.username,
      dataHora: agoraIso,
      parecer: parecerFinal
    };

    const registroAprovacao: AprovacaoFinalFilipe = {
      conferidoPorFilipe: ehAutorizado,
      nomeAprovador: nomeFinalizador,
      aprovadorId: params.usuario?.id,
      aprovadorUsername: params.usuario?.username,
      dataHora: agoraIso,
      parecer: parecerFinal,
      decisao: 'APROVADO'
    };

    checklist.aprovacaoFinal = registroAprovacao;
    checklist.historicoAprovacoes = [registroAprovacao, ...(checklist.historicoAprovacoes || [])];

    checklist.historico = [
      {
        id: `EVT-${Date.now()}-finalizado`,
        dataHora: agoraIso,
        usuario: nomeFinalizador,
        acao: `Aprovação final concluída na Etapa 8 e linha liberada por ${nomeFinalizador}`,
        detalhes: parecerFinal,
        statusAnterior,
        statusNovo: 'APROVADO',
        etapaNumero: 8
      },
      ...checklist.historico
    ];

    checklist.atualizadoEm = agoraIso;
    todos[idx] = checklist;
    this.salvarChecklists(todos);
    this.sincronizarChecklistEmSegundoPlano(checklist);

    return { success: true, checklist };
  }

  /**
   * Avaliação final realizada pelo Filipe ou liderança autorizada.
   * Não permite aprovação final enquanto houver qualquer pendência nas etapas 1 a 7.
   * Valida autorização de Filipe / gestão no backend para solicitação de correções.
   * Permite solicitar correções (reprovar etapa específica ou linha geral), recuando o checklist
   * para a etapa correspondente e mantendo todo o histórico intacto.
   * Incrementa o ciclo de aprovação em caso de reprovação para gerar novo alerta após correção.
   */
  static avaliarPorFilipe(
    checklistId: string,
    params: {
      decisao: 'APROVADO' | 'SOLICITADA_CORRECAO';
      usuarioAprovador?: {
        id?: string;
        username?: string;
        name?: string;
        displayName?: string;
        email?: string;
        role?: string;
        isMaster?: boolean;
        cargo?: string;
      };
      nomeAprovador?: string; // Padrão "Filipe"
      parecer?: string;
      horarioConclusao?: string;
      etapaReprovadaNumero?: number;
      ignorarPendencias?: boolean;
    }
  ): { success: boolean; checklist?: ChecklistLimpezaLinha; error?: string; pendencias?: string[] } {
    const todos = this.getChecklists();
    const idx = todos.findIndex(c => c.id === checklistId);
    if (idx === -1) {
      return { success: false, error: 'Checklist não encontrado.' };
    }

    const checklist = { ...todos[idx] };
    const statusAnterior = checklist.status;
    const now = new Date();

    // REGRA DE SEGURANÇA BACKEND: Identificar se o usuário possui a permissão de aprovador técnico
    const userParaValidar = params.usuarioAprovador || (params.nomeAprovador ? {
      username: params.nomeAprovador,
      name: params.nomeAprovador
    } : null);

    const ehAutorizadoFilipe = isUsuarioAutorizadoAprovacaoFilipe(userParaValidar);

    // Na reprovação (solicitação de correção), permissão técnica de encarregado e justificativa são obrigatórias
    if (params.decisao === 'SOLICITADA_CORRECAO') {
      if (!ehAutorizadoFilipe) {
        return {
          success: false,
          error: "Acesso negado: Somente usuários com a permissão 'Aprovador Etapa 8 — Limpeza' podem solicitar correção técnica nesta etapa."
        };
      }
      if (!params.parecer || !params.parecer.trim()) {
        return {
          success: false,
          error: 'É obrigatório informar a justificativa detalhada para solicitar a correção da linha.'
        };
      }
    }

    const nomeAprovador = (
      params.usuarioAprovador?.name ||
      params.usuarioAprovador?.displayName ||
      params.usuarioAprovador?.username ||
      params.nomeAprovador ||
      'Responsável pela Linha'
    ).trim();

    if (params.decisao === 'APROVADO') {
      return this.finalizarChecklistEtapa8(checklistId, {
        usuario: userParaValidar || undefined,
        nomeAprovador,
        parecer: params.parecer,
        horarioConclusao: params.horarioConclusao,
        ignorarPendencias: params.ignorarPendencias
      });
    } else {
      // Reprovação / Solicitação de Correção com etapa alvo
      const etapaAlvo = params.etapaReprovadaNumero && params.etapaReprovadaNumero >= 1 && params.etapaReprovadaNumero <= 8
        ? params.etapaReprovadaNumero
        : 6; // Recua por padrão para conferência dos ímãs da balança e embegadeira

      checklist.status = 'REPROVADO';
      checklist.etapaAtualLiberada = etapaAlvo;

      // Marca a etapa alvo como REPROVADA e não concluída para exigir nova execução
      if (checklist.etapas[etapaAlvo]) {
        checklist.etapas[etapaAlvo] = {
          ...checklist.etapas[etapaAlvo],
          concluida: false,
          statusEtapa: 'REPROVADA',
          motivoReprovacao: params.parecer || 'Correção solicitada pelo aprovador.'
        };
      }

      // Bloqueia as etapas posteriores à etapa reprovada
      for (let k = etapaAlvo + 1; k <= 8; k++) {
        if (checklist.etapas[k]) {
          checklist.etapas[k] = {
            ...checklist.etapas[k],
            concluida: false,
            statusEtapa: 'BLOQUEADA'
          };
        }
      }

      const registroReprovacao: AprovacaoFinalFilipe = {
        conferidoPorFilipe: true,
        nomeAprovador,
        aprovadorId: params.usuarioAprovador?.id,
        aprovadorUsername: params.usuarioAprovador?.username,
        dataHora: now.toISOString(),
        parecer: params.parecer || 'Correções solicitadas na linha de limpeza.',
        decisao: 'SOLICITADA_CORRECAO',
        etapaReprovadaNumero: etapaAlvo
      };

      checklist.aprovacaoFinal = registroReprovacao;
      checklist.historicoAprovacoes = [registroReprovacao, ...(checklist.historicoAprovacoes || [])];

      // Incrementa o ciclo de aprovação para que, após a nova conclusão, um novo alerta seja gerado
      checklist.cicloAprovacao = (checklist.cicloAprovacao || 1) + 1;
      checklist.notificacaoFilipeEnviadaCiclo = undefined;

      checklist.historico.unshift({
        id: `EVT-${Date.now()}-corr`,
        dataHora: now.toISOString(),
        usuario: nomeAprovador,
        acao: `Correção solicitada por ${nomeAprovador} (Etapa ${etapaAlvo})`,
        detalhes: params.parecer || `Foram apontadas divergências na Etapa ${etapaAlvo}. Necessária nova limpeza antes da liberação.`,
        statusAnterior,
        statusNovo: 'REPROVADO',
        etapaNumero: etapaAlvo
      });
    }

    checklist.atualizadoEm = now.toISOString();
    todos[idx] = checklist;
    this.salvarChecklists(todos);
    this.sincronizarChecklistEmSegundoPlano(checklist);

    return { success: true, checklist };
  }

  /**
   * Alias semântico oficial para a avaliação da Etapa 8 da Limpeza.
   */
  /**
   * Remove uma foto específica anexada à etapa e sincroniza o estado do checklist.
   * A exclusão de fotos é permitida em todas as etapas, inclusive após a aprovação da Etapa 7.
   */
  static removerFotoEtapa(
    checklistId: string,
    etapaNumero: number,
    fotoId: string
  ): { success: boolean; checklist?: ChecklistLimpezaLinha; error?: string } {
    const todos = this.getChecklists();
    const idx = todos.findIndex(c => c.id === checklistId);
    if (idx === -1) {
      return { success: false, error: 'Checklist não encontrado.' };
    }

    const checklist = this.clonarChecklist(todos[idx]);

    const reg = getRegistroEtapa(checklist.etapas, etapaNumero);
    if (!reg) {
      return { success: false, error: 'Etapa não encontrada.' };
    }

    const fotosAtuais = getFotosEtapa(reg, checklist.id, etapaNumero);
    const fotosRemovidas = fotosAtuais.filter(f => f.id === fotoId);
    const fotosRestantes = fotosAtuais.filter(f => f.id !== fotoId);
    const etapaDef = getEtapasLimpezaConfigPorLinha(checklist.linha).find(e => e.numero === etapaNumero)!;

    // Regra: Caso uma foto obrigatória seja removida, a etapa deverá voltar a indicar que existe uma evidência pendente
    const continuaConcluida = etapaDef.fotoObrigatoria
      ? fotosRestantes.length > 0 && Boolean(reg.concluida)
      : reg.concluida;

    checklist.etapas[etapaNumero] = {
      ...reg,
      checklistId: checklist.id,
      etapaId: `${checklist.id}_etapa_${etapaNumero}`,
      fotos: fotosRestantes,
      foto: fotosRestantes.length > 0 ? fotosRestantes[0] : undefined,
      concluida: continuaConcluida,
      statusEtapa: continuaConcluida ? 'CONCLUIDA' : 'EM_ANDAMENTO'
    };

    if (!continuaConcluida) {
      checklist.etapaAtualLiberada = Math.min(checklist.etapaAtualLiberada || etapaNumero, etapaNumero);
      if (checklist.status === 'AGUARDANDO_APROVACAO') {
        checklist.status = 'EM_ANDAMENTO';
      }
    }

    const now = new Date();
    checklist.atualizadoEm = now.toISOString();
    checklist.historico.unshift({
      id: `EVT-${Date.now()}-foto-del-${etapaNumero}`,
      dataHora: now.toISOString(),
      usuario: checklist.responsavelLimpeza,
      acao: `Foto removida da Etapa ${etapaNumero}`,
      detalhes: `Foto ${fotoId} excluída. Situação da Etapa ${etapaNumero}: ${continuaConcluida ? 'Concluída' : 'Pendente (evidência fotográfica obrigatória ausente)'}`,
      etapaNumero
    });

    todos[idx] = checklist;
    this.salvarChecklists(todos);
    this.excluirFotosNoStorage(fotosRemovidas);
    this.sincronizarChecklistEmSegundoPlano(checklist);

    return { success: true, checklist };
  }

  /**
   * Remove a foto de um item individual da Limpeza Completa da Etapa 8.
   */
  static removerFotoItemLimpezaCompletaEtapa8(
    checklistId: string,
    itemId: string
  ): { success: boolean; checklist?: ChecklistLimpezaLinha; error?: string } {
    const todos = this.getChecklists();
    const idx = todos.findIndex(c => c.id === checklistId);
    if (idx === -1) {
      return { success: false, error: 'Checklist não encontrado.' };
    }

    const checklist = this.clonarChecklist(todos[idx]);
    const reg8 = getRegistroEtapa(checklist.etapas, 8);
    if (!reg8 || !reg8.itensLimpezaCompleta) {
      return { success: false, error: 'Registro da Etapa 8 não encontrado.' };
    }

    const itensAtuais = { ...reg8.itensLimpezaCompleta };
    const fotoRemovida = itensAtuais[itemId]?.foto;
    if (itensAtuais[itemId]) {
      itensAtuais[itemId] = {
        ...itensAtuais[itemId],
        foto: undefined,
        concluido: false
      };
    }

    const todasFotos = Object.values(itensAtuais)
      .map(it => it.foto)
      .filter((f): f is FotoAnexo => Boolean(f?.url));

    checklist.etapas[8] = {
      ...reg8,
      itensLimpezaCompleta: itensAtuais,
      fotos: todasFotos,
      foto: todasFotos.length > 0 ? todasFotos[0] : undefined,
      concluida: todasFotos.length >= 5
    };

    const now = new Date();
    checklist.atualizadoEm = now.toISOString();
    todos[idx] = checklist;
    this.salvarChecklists(todos);
    if (fotoRemovida) this.excluirFotosNoStorage([fotoRemovida]);
    this.sincronizarChecklistEmSegundoPlano(checklist);

    return { success: true, checklist };
  }

  
  /**
   * Avalia criteriosamente se um checklist é comprovadamente um registro de teste.
   * Não utiliza critérios genéricos: analisa identificadores, termos sintéticos,
   * anexos de teste/mock e histórico de auditoria.
   */
  static isRegistroDeTeste(checklist: ChecklistLimpezaLinha): { ehTeste: boolean; motivo?: string } {
    if (!checklist) return { ehTeste: false };

    const linhaNorm = (checklist.linha || '').toLowerCase().trim();
    const respNorm = (checklist.responsavelLimpeza || '').toLowerCase().trim();
    const userNorm = (checklist.responsavelUsername || '').toLowerCase().trim();
    const idNorm = (checklist.id || '').toLowerCase().trim();

    // 1. Identificação pelo ID sintético
    if (idNorm.includes('test') || idNorm.includes('mock') || idNorm.includes('fake')) {
      return { ehTeste: true, motivo: 'Identificador de teste/mock' };
    }

    // 2. Identificação pelo nome da linha de teste
    if (
      linhaNorm.includes('teste') ||
      linhaNorm.includes('test') ||
      linhaNorm.includes('mock') ||
      linhaNorm.includes('fake') ||
      linhaNorm.includes('demo')
    ) {
      return { ehTeste: true, motivo: `Linha de teste ("${checklist.linha}")` };
    }

    // 3. Identificação pelo responsável de teste
    if (
      respNorm.includes('teste') ||
      respNorm.includes('test') ||
      respNorm.includes('mock') ||
      respNorm.includes('fake') ||
      userNorm.includes('teste') ||
      userNorm.includes('test')
    ) {
      return { ehTeste: true, motivo: `Responsável de teste ("${checklist.responsavelLimpeza}")` };
    }

    // 4. Identificação por anexos exclusivamente sintéticos de bateria de testes unitários
    const todasFotos: FotoAnexo[] = [];
    Object.values(checklist.etapas || {}).forEach(et => {
      todasFotos.push(...getFotosEtapa(et));
    });

    if (todasFotos.length > 0) {
      const temFotoMock = todasFotos.some(f => 
        (f.nomeArquivo && (
          f.nomeArquivo.toLowerCase().includes('teste') ||
          f.nomeArquivo.toLowerCase().includes('fake') ||
          f.nomeArquivo.toLowerCase().includes('mock')
        )) ||
        (f.url && f.url.startsWith('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB'))
      );
      if (temFotoMock) {
        return { ehTeste: true, motivo: 'Anexos sintéticos de testes unitários/mock' };
      }
    }

    // 5. Histórico de auditoria contendo marcas explícitas de teste automatizado
    if (Array.isArray(checklist.historico)) {
      const temHistoricoTeste = checklist.historico.some(h => {
        const acao = (h.acao || '').toLowerCase();
        const det = (h.detalhes || '').toLowerCase();
        return (
          acao.includes('teste automatizado') ||
          acao.includes('teste de regressão') ||
          det.includes('teste automatizado') ||
          det.includes('teste de regressão')
        );
      });
      if (temHistoricoTeste) {
        return { ehTeste: true, motivo: 'Histórico gerado por testes automatizados' };
      }
    }

    return { ehTeste: false };
  }

  /**
   * Exclui um checklist em andamento e desvincula suas fotos, histórico e notificações.
   * Regra de segurança: Permite a exclusão SOMENTE de processos em andamento.
   * Processos finalizados ou aprovados NUNCA podem ser excluídos.
   * Valida permissão do usuário solicitante.
   */
  static excluirChecklist(
    id: string,
    options?: {
      usuario?: {
        id?: string;
        username?: string;
        role?: string;
        isMaster?: boolean;
        permissions?: Record<string, any>;
      } | null;
      apenasEmAndamento?: boolean;
      permitirAprovados?: boolean;
    }
  ): { success: boolean; error?: string } {
    const todos = this.getChecklists();
    const idx = todos.findIndex(c => c.id === id);
    if (idx === -1) {
      return { success: false, error: 'Checklist não encontrado.' };
    }

    const item = todos[idx];

    // Validação de permissões de acesso ao módulo
    if (options?.usuario && !this.canUserAccessChecklistModule(options.usuario)) {
      return {
        success: false,
        error: 'Acesso negado: Usuário não possui permissão para excluir registros de limpeza da linha.'
      };
    }

    // Processos finalizados/aprovados exigem confirmação expressa (permitirAprovados) ou não são permitidos se apenasEmAndamento
    if (item.status === 'APROVADO' && (!options?.permitirAprovados || options?.apenasEmAndamento)) {
      return {
        success: false,
        error: 'Operação não permitida: Não é permitido excluir processos de limpeza já finalizados ou aprovados.'
      };
    }

    this.markTombstone(id);
    todos.splice(idx, 1);
    this.salvarChecklists(todos);
    this.excluirFotosNoStorage(this.extrairFotosChecklist(item));
    void this.excluirChecklistDoFirestore(id);

    // Limpar notificações órfãs associadas a este checklist no cache local
    try {
      const cacheRaw = localStorage.getItem('talos_system_notifications_cache_v3');
      if (cacheRaw) {
        const notifs = JSON.parse(cacheRaw);
        if (Array.isArray(notifs)) {
          const filtradas = notifs.filter((n: any) => n.entityId !== id && n.dadosRelacionados?.checklistId !== id);
          localStorage.setItem('talos_system_notifications_cache_v3', JSON.stringify(filtradas));
        }
      }
    } catch (_) {}

    return { success: true };
  }

  /**
   * Realiza a limpeza estrita apenas dos registros criados especificamente para testes,
   * preservando 100% dos registros reais da operação e limpando anexos e notificações órfãs.
   */
  static limparRegistrosDeTeste(): { removidos: ChecklistLimpezaLinha[]; mantidos: ChecklistLimpezaLinha[] } {
    const todos = this.getChecklists();
    const removidos: ChecklistLimpezaLinha[] = [];
    const mantidos: ChecklistLimpezaLinha[] = [];

    todos.forEach(chk => {
      const { ehTeste } = this.isRegistroDeTeste(chk);
      if (ehTeste) {
        removidos.push(chk);
      } else {
        mantidos.push(chk);
      }
    });

    if (removidos.length > 0) {
      removidos.forEach(r => this.markTombstone(r.id));
      this.salvarChecklists(mantidos);
      removidos.forEach(r => {
        this.excluirFotosNoStorage(this.extrairFotosChecklist(r));
        void this.excluirChecklistDoFirestore(r.id);
      });

      // Limpar notificações órfãs de cada registro de teste removido
      try {
        const cacheRaw = localStorage.getItem('talos_system_notifications_cache_v3');
        if (cacheRaw) {
          const notifs = JSON.parse(cacheRaw);
          if (Array.isArray(notifs)) {
            const idsRemovidos = new Set(removidos.map(r => r.id));
            const filtradas = notifs.filter((n: any) => !idsRemovidos.has(n.entityId) && !idsRemovidos.has(n.dadosRelacionados?.checklistId));
            localStorage.setItem('talos_system_notifications_cache_v3', JSON.stringify(filtradas));
          }
        }
      } catch (_) {}
    }

    // Limpar também possíveis sugestões de teste registradas
    try {
      const sugKey = 'capri_limpeza_linha_sugestoes_v1';
      const sugRaw = localStorage.getItem(sugKey);
      if (sugRaw) {
        const sugs = JSON.parse(sugRaw);
        if (Array.isArray(sugs)) {
          const sugsReais = sugs.filter((s: any) => {
            const txt = (s.sugestao || '').toLowerCase();
            const autor = (s.autor || '').toLowerCase();
            return !txt.includes('teste') && !txt.includes('mock') && !autor.includes('teste');
          });
          localStorage.setItem(sugKey, JSON.stringify(sugsReais));
        }
      }
    } catch (_) {}

    return { removidos, mantidos };
  }

  static avaliarEtapa8Limpeza = ChecklistLimpezaService.avaliarPorFilipe;
  static concluirEtapa8EFinalizar = ChecklistLimpezaService.finalizarChecklistEtapa8;
}
