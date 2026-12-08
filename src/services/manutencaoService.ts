// src/services/manutencaoService.ts - Serviço Central de Manutenção (CMMS) TALOS

import { db, auth } from './firebaseConfig';
import {
  fetchCollectionFromTurso,
  saveCollectionDocToTurso,
  batchSaveCollectionDocsToTurso,
  deleteCollectionDocFromTurso,
  fetchCollectionDocFromTurso
} from './tursoService';
import { 
  OrdemServico, 
  PlanoPreventiva, 
  ManutencaoAtivoResumo, 
  OsStatus,
  OsMaintenanceType,
  OsPriority,
  OsLogEntry
} from '../components/ordensServico/types';
import { AssetRecord } from '../components/inventarioPatrimonial/types';
import { almoxarifadoService } from './almoxarifadoService';
import { notificationEngine } from './notificationEngine';

const LOCAL_STORAGE_PREFIX = 'talos_manutencao_';

const COLS = {
  ORDENS: 'ordens_servico',
  PREVENTIVAS: 'manutencao_preventivas',
  PATRIMONIO: 'inventario_patrimonial',
};

/**
 * Converte recursivamente qualquer campo `undefined` para `null`
 * evitando erros do Firestore ('Unsupported field value: undefined')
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

export const DEFAULT_PLANO_PREVENTIVAS: PlanoPreventiva[] = [
  {
    id: 'prev-emp-01',
    titulo: 'Revisão Mensal e Lubrificação Geral de Empilhadeiras',
    descricao: 'Inspeção preventiva do sistema de elevação, freios, baterias e lubrificação das torres.',
    ativoId: 'ARMI-EMP-01',
    ativoTag: 'ARMI-EMP-01',
    ativoNome: 'Empilhadeira Elétrica Hyster',
    ativoDescricao: 'Empilhadeira Elétrica Hyster J1.60XMT',
    departamento: 'Armazém',
    periodicidadeDias: 30,
    periodicidadeLabel: 'Mensal',
    periodicidade: 'Mensal',
    tempoEstimadoHoras: 3,
    responsavelPadrao: 'Gustavo',
    responsavel: 'Gustavo',
    proximaExecucao: '2026-09-25',
    checklist: [
      'Checar nível e densidade do eletrólito da bateria tracionária',
      'Lubrificar correntes, roletes e guias da torre de elevação',
      'Inspecionar lonas e circuito hidráulico de freio',
      'Testar buzina, faróis e giroflex de segurança'
    ],
    ativo: true,
    criadoEm: '2026-09-01T08:00:00.000Z'
  },
  {
    id: 'prev-bal-01',
    titulo: 'Calibração Semestral e Teste de Células de Carga',
    descricao: 'Aferição metrológica preventiva com pesos-padrão e limpeza do fosso da balança rodoviária.',
    ativoId: 'BAL-ROD-01',
    ativoTag: 'BAL-ROD-01',
    ativoNome: 'Balança Rodoviária 80t - Saturno',
    ativoDescricao: 'Balança Rodoviária 80t - Saturno SB-80',
    departamento: 'Portaria',
    periodicidadeDias: 180,
    periodicidadeLabel: 'Semestral',
    periodicidade: 'Semestral',
    tempoEstimadoHoras: 4,
    responsavelPadrao: 'Terceiro',
    responsavel: 'Terceiro',
    proximaExecucao: '2026-10-15',
    checklist: [
      'Limpeza de detritos e inspeção de drenagem do fosso',
      'Verificação visual dos batentes longitudinais e transversais',
      'Teste de repetibilidade e excentricidade nas células de carga',
      'Emissão e arquivamento do certificado de calibração'
    ],
    ativo: true,
    criadoEm: '2026-09-01T08:00:00.000Z'
  },
  {
    id: 'prev-sel-01',
    titulo: 'Inspeção Óptica e Limpeza de Filtros de Ar',
    descricao: 'Limpeza minuciosa dos sensores CCD/ópticos e manutenção dos ejetores pneumáticos de café.',
    ativoId: 'MAQ-SEL-01',
    ativoTag: 'MAQ-SEL-01',
    ativoNome: 'Selecionadora Óptica Satake',
    ativoDescricao: 'Selecionadora Óptica Satake AlphaScan',
    departamento: 'Classificação',
    periodicidadeDias: 15,
    periodicidadeLabel: 'Quinzenal',
    periodicidade: 'Quinzenal',
    tempoEstimadoHoras: 2,
    responsavelPadrao: 'Gustavo',
    responsavel: 'Gustavo',
    proximaExecucao: '2026-09-20',
    checklist: [
      'Limpeza de lentes e janelas de quartzo com soprador desionizado',
      'Calibração de sensibilidade e iluminação LED de fundo',
      'Troca do elemento filtrante coalescente de ar comprimido',
      'Teste de disparo de ejeção rápida com grãos de café de teste'
    ],
    ativo: true,
    criadoEm: '2026-09-01T08:00:00.000Z'
  },
  {
    id: 'prev-comp-01',
    titulo: 'Troca de Óleo e Purga dos Purgadores Automáticos',
    descricao: 'Revisão trimestral do sistema de geração de ar comprimido para linhas de benefício e ensaque.',
    ativoId: 'UTIL-COMP-01',
    ativoTag: 'UTIL-COMP-01',
    ativoNome: 'Compressor Atlas Copco GA37',
    ativoDescricao: 'Compressor de Parafuso Atlas Copco GA37',
    departamento: 'Armazém',
    periodicidadeDias: 90,
    periodicidadeLabel: 'Trimestral',
    periodicidade: 'Trimestral',
    tempoEstimadoHoras: 3,
    responsavelPadrao: 'Equipe Interna',
    responsavel: 'Equipe Interna',
    proximaExecucao: '2026-10-05',
    checklist: [
      'Drenagem de condensado e teste elétrico da válvula solenóide de purga',
      'Verificação do nível e viscosidade do óleo sintético Roto-Inject',
      'Limpeza da colmeia do radiador com ar comprimido',
      'Medição de amperagem e ruído dos rolamentos do motor elétrico'
    ],
    ativo: true,
    criadoEm: '2026-09-01T08:00:00.000Z'
  }
];

class ManutencaoService {
  private ordens: OrdemServico[] = [];
  private preventivas: PlanoPreventiva[] = [];
  private listeners: Set<() => void> = new Set();
  private isInitialized = false;
  private unsubs: (() => void)[] = [];

  constructor() {
    this.loadFromCache();
    if (typeof window !== 'undefined') {
      if (auth.currentUser) {
        this.initRealtimeFirestore();
      }
      try {
        auth.onAuthStateChanged((fbUser) => {
          if (fbUser) {
            this.resetListeners();
            this.initRealtimeFirestore();
          }
        });
      } catch (_) {}
      const handleReset = () => {
        this.resetListeners();
        this.ordens = [];
        this.preventivas = [];
        this.notify();
      };
      window.addEventListener('capri_nexus_logout', handleReset);
      window.addEventListener('capri_clear_operational_caches', handleReset);
    }
  }

  private resetListeners() {
    this.unsubs.forEach(u => {
      try { u(); } catch (_) {}
    });
    this.unsubs = [];
    this.isInitialized = false;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach(cb => {
      try { cb(); } catch (err) { console.error('[ManutencaoService] Erro em listener:', err); }
    });
  }

  private loadFromCache() {
    try {
      const cachedOrdens = localStorage.getItem(LOCAL_STORAGE_PREFIX + 'ordens');
      const cachedPrev = localStorage.getItem(LOCAL_STORAGE_PREFIX + 'preventivas');

      const isCleared = localStorage.getItem(LOCAL_STORAGE_PREFIX + 'cleared') === 'true';
      if (cachedOrdens) this.ordens = JSON.parse(cachedOrdens);
      if (cachedPrev) {
        const parsed = JSON.parse(cachedPrev);
        if (Array.isArray(parsed)) {
          this.preventivas = parsed;
        }
      } else if (!isCleared) {
        this.preventivas = [];
      }
    } catch (_) {}
  }

  private saveToCache() {
    try {
      localStorage.setItem(LOCAL_STORAGE_PREFIX + 'ordens', JSON.stringify(this.ordens));
      localStorage.setItem(LOCAL_STORAGE_PREFIX + 'preventivas', JSON.stringify(this.preventivas));
    } catch (_) {}
  }

  public async init(): Promise<void> {
    this.initRealtimeFirestore();
  }

  private mapRawOrdem(id: string, data: any): OrdemServico {
    const rawNum = String(data.numeroOS || data.numeroOs || id).replace(/\D/g, '');
    const numInt = parseInt(rawNum, 10) || 0;
    const statusMapeado: OsStatus = (data.status === 'Concluido' || data.status === 'CONCLUIDA')
      ? 'CONCLUIDA'
      : ((data.status === 'Em Aberto' || data.status === 'ABERTA') ? 'ABERTA' : (data.status || 'ABERTA'));

    return {
      id,
      dataAbertura: data.dataAbertura || new Date().toISOString().split('T')[0],
      equipamento: data.equipamento || data.nomeEquipamento || 'Geral',
      tipoManutencao: data.tipoManutencao || 'Corretiva',
      descricaoOcorrencia: data.descricaoOcorrencia || data.descricao || '',
      ...data,
      numeroOs: numInt,
      numeroOS: data.numeroOS || String(numInt).padStart(2, '0'),
      numeroOSFormatado: data.numeroOSFormatado || `OS-${String(numInt).padStart(2, '0')}`,
      titulo: data.titulo || `${data.equipamento || data.nomeEquipamento || 'Equipamento'} - ${data.tipoManutencao || data.tipo || 'Manutenção'}`,
      nomeEquipamento: data.nomeEquipamento || data.equipamento || 'Geral',
      departamento: data.departamento || data.setor || 'Geral',
      setor: data.setor || data.departamento || 'Geral',
      abertoPor: data.abertoPor || data.solicitante || 'Operador',
      solicitante: data.solicitante || data.abertoPor || 'Operador',
      descricao: data.descricao || data.descricaoOcorrencia || '',
      status: statusMapeado,
      custo: Number(data.custo) || 0,
    } as unknown as OrdemServico;
  }

  private async loadOrdensFromTursoFallback() {
    try {
      const [tursoOrdens, tursoPreventivas] = await Promise.all([
        fetchCollectionFromTurso<any>(COLS.ORDENS),
        fetchCollectionFromTurso<any>(COLS.PREVENTIVAS)
      ]);

      if (Array.isArray(tursoOrdens) && tursoOrdens.length > 0) {
        const byId = new Map<string, OrdemServico>();
        for (const d of tursoOrdens) {
          if (!d || d.excluido === true) continue;
          const mapped = this.mapRawOrdem(String(d.id), d);
          if (!byId.has(mapped.id)) {
            byId.set(mapped.id, mapped);
          }
        }
        const loaded = Array.from(byId.values());
        loaded.sort((a, b) => (b.numeroOs || 0) - (a.numeroOs || 0));
        this.ordens = loaded;
      }

      if (Array.isArray(tursoPreventivas) && tursoPreventivas.length > 0) {
        const prevById = new Map<string, PlanoPreventiva>();
        for (const p of tursoPreventivas) {
          if (!p || !p.id || p.excluido === true) continue;
          if (!prevById.has(String(p.id))) {
            prevById.set(String(p.id), p as PlanoPreventiva);
          }
        }
        this.preventivas = Array.from(prevById.values());
      }

      this.saveToCache();
      this.notify();
    } catch (err) {
      console.warn('[ManutencaoService] Aviso ao ler Turso ordens_servico/preventivas:', err);
    }
  }

  private initRealtimeFirestore() {
    this.isInitialized = true;

    // Fonte única de verdade: Turso via /api/turso (sem listeners onSnapshot do Firestore)
    void this.loadOrdensFromTursoFallback();
  }

  private _legacyDisabledSnapshots() {
    try {
      // 1. Snapshot de Ordens de Serviço (carregamento completo e ordenação em memória segura)
      const unsubOrdens = db.collection(COLS.ORDENS).onSnapshot(snap => {
        if (snap.empty && this.ordens.length > 0) {
          return;
        }
        const loaded = snap.docs
          .filter(doc => doc.data()?.excluido !== true)
          .map(doc => this.mapRawOrdem(doc.id, doc.data()));
        loaded.sort((a, b) => (b.numeroOs || 0) - (a.numeroOs || 0));
        this.ordens = loaded;
        this.saveToCache();
        this.notify();
      }, err => {
        console.warn('[ManutencaoService] Erro realtime ordens_servico:', err);
        if (this.ordens.length === 0) {
          this.loadFromCache();
          this.notify();
        }
      });
      this.unsubs.push(unsubOrdens);

      // 2. Snapshot de Planos Preventivos
      const unsubPrev = db.collection(COLS.PREVENTIVAS).onSnapshot(snap => {
        if (snap.empty) {
          this.preventivas = [];
          this.saveToCache();
        } else {
          this.preventivas = snap.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          } as PlanoPreventiva));
          this.saveToCache();
        }
        this.notify();
      }, err => console.warn('[ManutencaoService] Erro realtime preventivas:', err));
      this.unsubs.push(unsubPrev);

    } catch (err) {
      console.warn('[ManutencaoService] Falha ao iniciar listeners:', err);
    }
  }

  // --- CONSULTAS ---

  public getOrdens(): OrdemServico[] {
    return [...this.ordens];
  }

  public getOrdem(numeroOsOrId: number | string): OrdemServico | undefined {
    const search = String(numeroOsOrId).trim();
    return this.ordens.find(o => String(o.numeroOs) === search || o.id === search);
  }

  public getOrdensByAtivo(ativoTagOrId: string): OrdemServico[] {
    const clean = ativoTagOrId.trim().toLowerCase();
    return this.ordens.filter(o => 
      (o.ativoId && o.ativoId.toLowerCase() === clean) ||
      (o.ativoTag && o.ativoTag.toLowerCase() === clean) ||
      (o.equipamentoTag && o.equipamentoTag.toLowerCase() === clean) ||
      (o.equipamento && o.equipamento.toLowerCase().includes(clean))
    );
  }

  public getPreventivas(): PlanoPreventiva[] {
    return [...this.preventivas];
  }

  // Consolidação de Indicadores por Ativo do Inventário Patrimonial
  public getAtivosComResumo(ativos: AssetRecord[]): ManutencaoAtivoResumo[] {
    return ativos.map(ativo => {
      const ordensDoAtivo = this.getOrdensByAtivo(ativo.tag || ativo.id);
      
      let custoTotal = 0;
      let downtimeTotal = 0;
      let totalCorretivas = 0;
      let totalPreventivas = 0;
      let ultimaData: string | undefined = undefined;

      ordensDoAtivo.forEach(o => {
        custoTotal += (o.custo || 0);
        downtimeTotal += (o.tempoParadaHoras || 0);

        if (o.tipoManutencao === 'Preventiva') {
          totalPreventivas++;
        } else {
          totalCorretivas++;
        }

        const dataO = o.dataFechamento || o.dataAbertura;
        if (dataO && (!ultimaData || new Date(dataO) > new Date(ultimaData))) {
          ultimaData = dataO;
        }
      });

      return {
        id: ativo.id,
        tag: ativo.tag || ativo.id,
        descricao: ativo.description || 'Equipamento',
        localizacao: ativo.room ? `${ativo.macroArea} - ${ativo.room}` : ativo.macroArea,
        fabricante: ativo.manufacturer,
        modelo: ativo.model,
        statusPatrimonio: ativo.status,
        totalOs: ordensDoAtivo.length,
        totalCorretivas,
        totalPreventivas,
        custoTotalAcumulado: custoTotal,
        horasDowntimeTotal: downtimeTotal,
        ultimaManutencao: ultimaData || ativo.lastMaintenanceDate,
        ordens: ordensDoAtivo,
      };
    });
  }

  // Formatação Padronizada de Dois Dígitos em Diante (ex: OS-01, OS-02...)
  public formatarNumeroOs(numero: number): string {
    if (!numero || isNaN(numero) || numero <= 0) return 'OS-01';
    return `OS-${String(numero).padStart(2, '0')}`;
  }

  // Próximo Número Sequencial Seguro (Inicia a partir de 1 ou do maior número no banco)
  public getProximoNumeroOs(): number {
    if (!this.ordens || this.ordens.length === 0) return 1;
    const validNums = this.ordens
      .map(o => {
        if (typeof o.numeroOs === 'number' && !isNaN(o.numeroOs) && o.numeroOs > 0) return o.numeroOs;
        const raw = String((o as any).numeroOS || o.id || '').replace(/\D/g, '');
        const parsed = parseInt(raw, 10);
        return !isNaN(parsed) && parsed > 0 ? parsed : 0;
      })
      .filter((n): n is number => typeof n === 'number' && !isNaN(n) && n > 0);
    if (validNums.length === 0) return 1;
    const max = Math.max(...validNums);
    return Math.max(max + 1, 1);
  }

  // Consulta ou reserva atomicamente o próximo número de O.S. usando Turso + memória local
  public async fetchUltimoNumeroOsFirestore(): Promise<number> {
    try {
      const seqDoc = await fetchCollectionDocFromTurso<any>('system_config', 'sequenciador_os');
      const proxTurso = Number(seqDoc?.proximoNumero || 0);
      const localMax = this.getProximoNumeroOs();
      if (proxTurso > 0) {
        return Math.max(proxTurso, localMax);
      }

      const tursoOrdens = await fetchCollectionFromTurso<any>(COLS.ORDENS);
      if (Array.isArray(tursoOrdens) && tursoOrdens.length > 0) {
        const maxNum = tursoOrdens.reduce((max, item) => {
          const n = Number(item?.numeroOs || String(item?.numeroOS || item?.id || '').replace(/\D/g, '')) || 0;
          return n > max ? n : max;
        }, 0);
        if (maxNum > 0) {
          return Math.max(maxNum + 1, localMax);
        }
      }
      return localMax;
    } catch (err) {
      console.warn('Erro ao consultar Turso para próximo número de O.S:', err);
      return this.getProximoNumeroOs();
    }
  }

  private async reservarProximoNumeroOsAtomico(): Promise<number> {
    const seqRef = db.collection('system_config').doc('sequenciador_os');
    const maxLocalOrServer = await this.fetchUltimoNumeroOsFirestore();
    const hasCustomMockTx = Object.prototype.hasOwnProperty.call(db, 'runTransaction');
    const isRealSeqRef = Boolean((seqRef as any)?.firestore);
    if (typeof db.runTransaction === 'function' && (hasCustomMockTx || isRealSeqRef)) {
      try {
        return await db.runTransaction(async (tx) => {
          const snap = await tx.get(seqRef);
          const proxSeq = snap.exists ? Number(snap.data()?.proximoNumero || 0) : 0;
          const escolhido = Math.max(proxSeq, maxLocalOrServer, 1);
          tx.set(seqRef, {
            proximoNumero: escolhido + 1,
            ultimoNumero: escolhido,
            atualizadoEm: new Date().toISOString()
          }, { merge: true });
          return escolhido;
        });
      } catch (_) {}
    }
    return maxLocalOrServer;
  }

  // --- CRIAÇÃO E GESTÃO DE O.S ---

  public async criarOrdem(dados: Omit<OrdemServico, 'id' | 'numeroOs'> & { numeroOs?: number }): Promise<OrdemServico> {
    let numeroOs = dados.numeroOs;
    if (!numeroOs || numeroOs <= 0) {
      numeroOs = await this.reservarProximoNumeroOsAtomico();
    }
    const id = `OS-${String(numeroOs).padStart(2, '0')}`;
    const nowIso = new Date().toISOString();
    const todayYmd = nowIso.split('T')[0];

    const novaOrdem: OrdemServico = {
      ...dados,
      id,
      numeroOs,
      numeroOSFormatado: dados.numeroOSFormatado || this.formatarNumeroOs(numeroOs),
      setor: dados.setor || dados.departamento || 'Geral',
      maquinaParada: Boolean(dados.maquinaParada),
      descricao: dados.descricao || dados.descricaoOcorrencia || '',
      abertoPor: dados.abertoPor || dados.solicitante || 'Operador',
      pecasRequisitadas: dados.pecasRequisitadas || [],
      dataAbertura: dados.dataAbertura || todayYmd,
      status: dados.status || 'ABERTA',
      custo: dados.custo || 0,
      custoPecas: dados.custoPecas || 0,
      custoMaoDeObra: dados.custoMaoDeObra || 0,
      custoTerceiros: dados.custoTerceiros || 0,
      pecasUtilizadas: dados.pecasUtilizadas || [],
      tempoParadaHoras: dados.tempoParadaHoras || 0,
      is_test: Boolean(dados.is_test || false),
      criadoEm: nowIso,
      atualizadoEm: nowIso,
      historicoLogs: dados.historicoLogs || [
        {
          id: `log-${Date.now()}-abertura`,
          dataHora: nowIso,
          usuario: dados.solicitante || dados.abertoPor || 'Operador',
          acao: 'Abertura de O.S',
          detalhes: `Ordem aberta como "${dados.tipoManutencao || 'Corretiva'}" para o equipamento "${dados.equipamento || 'Geral'}". Prioridade: ${dados.prioridade || 'Média'}.`,
          tipo: 'abertura'
        }
      ],
    };

    // Salva no Turso (fonte oficial) + espelho legado opcional
    const payloadSanitizado = sanitizeFirestoreDoc(novaOrdem);
    await saveCollectionDocToTurso(COLS.ORDENS, id, payloadSanitizado);
    try {
      await db.collection(COLS.ORDENS).doc(id).set(payloadSanitizado, { merge: true });
    } catch (_) {}

    // Atualiza sequenciador mestre em system_config no Turso
    const seqPayload = {
      id: 'sequenciador_os',
      proximoNumero: numeroOs + 1,
      ultimoNumero: numeroOs,
      atualizadoEm: nowIso
    };
    void saveCollectionDocToTurso('system_config', 'sequenciador_os', seqPayload);
    try {
      await db.collection('system_config').doc('sequenciador_os').set(seqPayload, { merge: true });
    } catch (_) {}

    // Atualiza cache local imediatamente
    const existIdx = this.ordens.findIndex(o => o.id === id);
    if (existIdx >= 0) {
      this.ordens[existIdx] = novaOrdem;
    } else {
      this.ordens.unshift(novaOrdem);
    }
    this.saveToCache();
    this.notify();

    // Emite Notificação Centralizada
    try {
      notificationEngine.emitEvent({
        deduplicationKey: `os-abertura-${numeroOs}`,
        tipo: 'os',
        prioridade: novaOrdem.prioridade === 'Urgente' ? 'CRÍTICA' : novaOrdem.prioridade === 'Alta' ? 'IMPORTANTE' : 'INFO',
        titulo: `Nova O.S #${numeroOs} - ${novaOrdem.equipamento}`,
        mensagem: `Abertura de O.S (${novaOrdem.tipoManutencao}) para ${novaOrdem.equipamento} por ${novaOrdem.solicitante}.`,
        modulo: 'ordens_servico',
        moduloLabel: 'Manutenção',
        entityType: 'os',
        entityId: String(numeroOs),
        destinatarios: ['admin', 'manutencao', 'control'],
        targetView: 'ordens_servico',
      });
    } catch (err) {
      console.warn('[ManutencaoService] Erro ao emitir notificação:', err);
    }

    return novaOrdem;
  }

  // --- CRIAÇÃO EM LOTE DE O.S PREVENTIVAS (PACOTES DE EQUIPAMENTOS) ---
  public async criarOrdensPreventivasEmLote(params: {
    ativos: Array<{
      id: string;
      tag: string;
      nome: string;
      setor?: string;
      macroArea?: string;
      room?: string;
    }>;
    tituloPadrao: string;
    descricaoPadrao: string;
    dataAbertura?: string;
    prioridade?: OsPriority;
    responsavel?: string;
    abertoPor?: string;
  }): Promise<OrdemServico[]> {
    if (!params.ativos || params.ativos.length === 0) {
      throw new Error('Nenhum equipamento foi selecionado para o lote preventivo.');
    }

    const startNum = await this.fetchUltimoNumeroOsFirestore();
    const nowIso = new Date().toISOString();
    const todayYmd = params.dataAbertura || nowIso.split('T')[0];
    const batchOrders: OrdemServico[] = [];
    let curNum = startNum;

    for (const ativo of params.ativos) {
      const id = `OS-${String(curNum).padStart(2, '0')}`;
      const ordem: OrdemServico = {
        id,
        numeroOs: curNum,
        numeroOSFormatado: this.formatarNumeroOs(curNum),
        titulo: `${params.tituloPadrao} — ${ativo.nome || ativo.tag}`,
        tipoManutencao: 'Preventiva',
        equipamento: ativo.nome || `Ativo ${ativo.tag}`,
        nomeEquipamento: ativo.nome || `Ativo ${ativo.tag}`,
        ativoId: ativo.id,
        ativoTag: ativo.tag,
        departamento: ativo.setor || ativo.macroArea || 'Geral',
        setor: ativo.setor || ativo.macroArea || 'Geral',
        localizacao: ativo.room || ativo.setor || 'Geral',
        sala: ativo.room || 'Geral',
        abertoPor: params.abertoPor || 'Manutenção Capri Nexus',
        solicitante: params.abertoPor || 'Manutenção Capri Nexus',
        responsavel: params.responsavel || 'Equipe de Manutenção',
        tecnicoResponsavel: params.responsavel || 'Equipe de Manutenção',
        prioridade: params.prioridade || 'Média',
        status: 'ABERTA',
        descricaoOcorrencia: params.descricaoPadrao,
        descricao: params.descricaoPadrao,
        dataAbertura: todayYmd,
        maquinaParada: false,
        pecasRequisitadas: [],
        pecasUtilizadas: [],
        custo: 0,
        custoPecas: 0,
        custoMaoDeObra: 0,
        custoTerceiros: 0,
        tempoParadaHoras: 0,
        criadoEm: nowIso,
        atualizadoEm: nowIso,
      };

      const payload = sanitizeFirestoreDoc(ordem);
      try {
        await db.collection(COLS.ORDENS).doc(id).set(payload, { merge: true });
      } catch (_) {}
      batchOrders.push(ordem);
      curNum++;
    }

    await batchSaveCollectionDocsToTurso(
      COLS.ORDENS,
      batchOrders.map(o => ({ docId: o.id, payload: sanitizeFirestoreDoc(o) }))
    );

    // Atualiza sequenciador mestre
    const seqBatchPayload = {
      id: 'sequenciador_os',
      proximoNumero: curNum,
      ultimoNumero: curNum - 1,
      atualizadoEm: nowIso
    };
    void saveCollectionDocToTurso('system_config', 'sequenciador_os', seqBatchPayload);
    try {
      await db.collection('system_config').doc('sequenciador_os').set(seqBatchPayload, { merge: true });
    } catch (_) {}

    // Atualiza estado local em memória e cache
    this.ordens = [...batchOrders.reverse(), ...this.ordens];
    this.ordens.sort((a, b) => (b.numeroOs || 0) - (a.numeroOs || 0));
    this.saveToCache();
    this.notify();

    // Notificação Centralizada
    try {
      notificationEngine.emitEvent({
        deduplicationKey: `os-batch-${Date.now()}`,
        tipo: 'os',
        prioridade: 'INFO',
        titulo: `Lote de Preventivas: ${batchOrders.length} O.S Geradas`,
        mensagem: `Foram abertas ${batchOrders.length} Ordens de Serviço Preventivas sequenciais.`,
        modulo: 'ordens_servico',
        moduloLabel: 'Manutenção',
        entityType: 'os',
        entityId: `Lote-${batchOrders.length}`,
        destinatarios: ['admin', 'manutencao', 'control'],
        targetView: 'ordens_servico',
      });
    } catch (_) {}

    return batchOrders;
  }

  // Reversão de custos e contadores acumulados no Ativo Patrimonial
  private async reverterIndicadoresAtivoPatrimonial(ord: OrdemServico): Promise<void> {
    if (!ord.ativoId && !ord.ativoTag) return;
    try {
      let ativoRef: any = null;
      let snap: any = null;

      if (ord.ativoId) {
        ativoRef = db.collection(COLS.PATRIMONIO).doc(ord.ativoId);
        snap = await ativoRef.get();
      }

      if ((!snap || !snap.exists) && ord.ativoTag) {
        const qSnap = await db.collection(COLS.PATRIMONIO).where('tag', '==', ord.ativoTag).limit(1).get();
        if (!qSnap.empty) {
          ativoRef = qSnap.docs[0].ref;
          snap = qSnap.docs[0];
        }
      }

      if (ativoRef && snap && snap.exists) {
        const dataAtivo = snap.data() as AssetRecord;
        const custoAntigo = Number(dataAtivo.custoTotalManutencaoAcumulado || 0);
        const totalOsAntigo = Number(dataAtivo.totalOsRealizadas || 0);
        const historicoIds = (dataAtivo.historicoOsIds || []).filter(num => num !== ord.numeroOs);
        const custoOrd = Number(ord.custo || 0);

        await ativoRef.set({
          custoTotalManutencaoAcumulado: Math.max(0, custoAntigo - custoOrd),
          totalOsRealizadas: Math.max(0, totalOsAntigo - 1),
          historicoOsIds: historicoIds,
        }, { merge: true });
      }
    } catch (err) {
      console.warn('[ManutencaoService] Falha ao reverter indicadores no Inventário Patrimonial:', err);
    }
  }

  public async atualizarOrdem(
    numeroOsOrId: number | string, 
    updates: Partial<OrdemServico>, 
    usuarioResponsavel = 'Sistema',
    options?: { skipAlmoxarifadoSync?: boolean }
  ): Promise<void> {
    const id = String(numeroOsOrId);
    let ord = this.ordens.find(o => o.id === id || String(o.numeroOs) === id);
    let docId = ord ? ord.id : id;

    if (!ord) {
      try {
        const snap = await db.collection(COLS.ORDENS).doc(id).get();
        if (snap.exists) {
          docId = snap.id;
          ord = { id: snap.id, ...snap.data() } as OrdemServico;
        } else {
          const qSnap = await db.collection(COLS.ORDENS).where('numeroOs', '==', Number(id)).limit(1).get();
          if (!qSnap.empty) {
            docId = qSnap.docs[0].id;
            ord = { id: docId, ...qSnap.docs[0].data() } as OrdemServico;
          }
        }
      } catch (err) {
        console.warn('[ManutencaoService] Aviso ao localizar documento da O.S:', err);
      }
    }

    if (ord) {
      const isCancelando = (updates.status === 'CANCELADA' || updates.status === 'Cancelado') && 
                            ord.status !== 'CANCELADA' && ord.status !== 'Cancelado';

      // 1. REGRA CRÍTICA DE CANCELAMENTO: Estorno total de estoque e reversão patrimonial
      if (isCancelando) {
        const pecasBaixadas = (ord.pecasUtilizadas || []).filter(p => p.baixadaNoAlmoxarifado);
        for (const p of pecasBaixadas) {
          try {
            await almoxarifadoService.registrarMovimentacao({
              area: 'armazem',
              itemId: p.itemId,
              codigo: p.codigo,
              tipo: 'ENTRADA',
              quantidade: p.quantidade,
              usuario: usuarioResponsavel,
              numeroOs: String(ord.numeroOs),
              equipamento: ord.equipamento,
              ativoTag: ord.ativoTag,
              ativoId: ord.ativoId,
              motivo: `Estorno por cancelamento da O.S #${ord.numeroOs} - ${ord.equipamento}`,
              is_test: Boolean(ord.is_test)
            });
            p.baixadaNoAlmoxarifado = false;
          } catch (err: any) {
            console.warn(`[ManutencaoService] Erro ao estornar peça [${p.codigo}] por cancelamento:`, err?.message);
          }
        }

        if (updates.pecasUtilizadas) {
          updates.pecasUtilizadas = updates.pecasUtilizadas.map(p => ({
            ...p,
            baixadaNoAlmoxarifado: false
          }));
        }

        // Ao cancelar a O.S, zera os custos de peças já que foram estornadas
        updates.custoPecas = 0;
        const cMO = updates.custoMaoDeObra !== undefined ? Number(updates.custoMaoDeObra) : Number(ord.custoMaoDeObra || 0);
        const cTerc = updates.custoTerceiros !== undefined ? Number(updates.custoTerceiros) : Number(ord.custoTerceiros || 0);
        const cOutros = updates.custoOutros !== undefined ? Number(updates.custoOutros) : Number(ord.custoOutros || 0);
        updates.custo = cMO + cTerc + cOutros;

        // Se a O.S estava concluída, reverte o custo e contagem do ativo
        if (ord.status === 'CONCLUIDA' || ord.status === 'Concluído') {
          await this.reverterIndicadoresAtivoPatrimonial(ord);
        }

        // Registra o evento de cancelamento no histórico da O.S
        const historicoAtual = ord.historicoLogs ? [...ord.historicoLogs] : [];
        const temLogCancelamento = historicoAtual.some(l => l.tipo === 'cancelamento' || l.acao?.toLowerCase().includes('cancelamento'));
        if (!temLogCancelamento) {
          historicoAtual.push({
            id: `log-${Date.now()}-cancelamento`,
            dataHora: new Date().toISOString(),
            usuario: usuarioResponsavel,
            acao: 'Cancelamento da O.S',
            detalhes: `Ordem de serviço cancelada por ${usuarioResponsavel} com estorno de estoque no Almoxarifado.`,
            tipo: 'cancelamento'
          });
          updates.historicoLogs = historicoAtual;
        }
      } 
      // 2. REGRA DE AJUSTE / REMOÇÃO DE PEÇAS JÁ BAIXADAS (quando O.S não está sendo cancelada e não foi suprimido o sync do Almoxarifado)
      else if (!options?.skipAlmoxarifadoSync && updates.pecasUtilizadas && ord.pecasUtilizadas && ord.pecasUtilizadas.length > 0) {
        const oldPecas = ord.pecasUtilizadas;
        const newPecas = [...updates.pecasUtilizadas];

        // Conjunto de índices de newPecas já pareados para garantir correspondência 1-para-1
        const matchedNewIndices = new Set<number>();

        for (const pOld of oldPecas) {
          if (!pOld.baixadaNoAlmoxarifado) continue;

          // Busca estritamente primeiro por id único da linha
          let matchedIdx = -1;
          if (pOld.id) {
            matchedIdx = newPecas.findIndex((p, idx) => !matchedNewIndices.has(idx) && p.id === pOld.id);
          }

          // Se não encontrou por id (ou pOld não possuía id prévio), busca por itemId/codigo
          // EXCLUSIVAMENTE entre linhas que também estejam marcadas como baixadas (baixadaNoAlmoxarifado === true).
          // NUNCA casar uma linha baixada com uma linha que foi adicionada/mantida como pendente (!p.baixadaNoAlmoxarifado),
          // pois isso converteria a linha pendente em baixada e anularia a reserva do estoque!
          if (matchedIdx === -1) {
            matchedIdx = newPecas.findIndex((p, idx) => 
              !matchedNewIndices.has(idx) && 
              ((p.itemId && p.itemId === pOld.itemId) || (p.codigo && p.codigo === pOld.codigo)) &&
              p.baixadaNoAlmoxarifado === true
            );
          }

          if (matchedIdx >= 0) {
            matchedNewIndices.add(matchedIdx);
            const pNew = newPecas[matchedIdx];

            if (pNew.quantidade < pOld.quantidade) {
              // Quantidade foi reduzida: Estorna a diferença ao Almoxarifado
              const diff = pOld.quantidade - pNew.quantidade;
              try {
                await almoxarifadoService.registrarMovimentacao({
                  area: 'armazem',
                itemId: pOld.itemId,
                  codigo: pOld.codigo,
                  tipo: 'ENTRADA',
                  quantidade: diff,
                  usuario: usuarioResponsavel,
                  numeroOs: String(ord.numeroOs),
                  equipamento: ord.equipamento,
                  ativoTag: ord.ativoTag,
                  ativoId: ord.ativoId,
                  motivo: `Estorno por redução de quantidade na O.S #${ord.numeroOs} - ${ord.equipamento}`,
                  is_test: Boolean(ord.is_test)
                });
                pNew.baixadaNoAlmoxarifado = true;
              } catch (err: any) {
                console.warn(`[ManutencaoService] Erro ao estornar diferença [${pOld.codigo}]:`, err?.message);
              }
            } else if (pNew.quantidade > pOld.quantidade && (ord.status === 'CONCLUIDA' || updates.status === 'CONCLUIDA')) {
              // Quantidade foi aumentada em O.S concluída: Baixa complementar do estoque
              const diff = pNew.quantidade - pOld.quantidade;
              try {
                await almoxarifadoService.registrarMovimentacao({
                  area: 'armazem',
                itemId: pOld.itemId,
                  codigo: pOld.codigo,
                  tipo: 'SAIDA',
                  quantidade: diff,
                  usuario: usuarioResponsavel,
                  numeroOs: String(ord.numeroOs),
                  equipamento: ord.equipamento,
                  ativoTag: ord.ativoTag,
                  ativoId: ord.ativoId,
                  motivo: `Baixa complementar por aumento de quantidade na O.S #${ord.numeroOs} - ${ord.equipamento}`,
                  is_test: Boolean(ord.is_test)
                });
                pNew.baixadaNoAlmoxarifado = true;
              } catch (err: any) {
                console.warn(`[ManutencaoService] Erro ao baixar acréscimo [${pOld.codigo}]:`, err?.message);
              }
            } else {
              // Mantém baixada
              pNew.baixadaNoAlmoxarifado = true;
            }
          } else {
            // A linha baixada foi removida da O.S: Estorna a quantidade total correspondente ao Almoxarifado
            try {
              await almoxarifadoService.registrarMovimentacao({
                area: 'armazem',
                itemId: pOld.itemId,
                codigo: pOld.codigo,
                tipo: 'ENTRADA',
                quantidade: pOld.quantidade,
                usuario: usuarioResponsavel,
                numeroOs: String(ord.numeroOs),
                equipamento: ord.equipamento,
                ativoTag: ord.ativoTag,
                ativoId: ord.ativoId,
                motivo: `Estorno por remoção de item na O.S #${ord.numeroOs} - ${ord.equipamento}`,
                is_test: Boolean(ord.is_test)
              });
            } catch (err: any) {
              console.warn(`[ManutencaoService] Erro ao estornar item removido [${pOld.codigo}]:`, err?.message);
            }
          }
        }

        updates.pecasUtilizadas = newPecas;

        // Recalcula custos da O.S
        let cPecasNovo = 0;
        newPecas.forEach(p => {
          cPecasNovo += (Number(p.valorTotal) || (Number(p.quantidade) * Number(p.custoUnitario)) || 0);
        });
        updates.custoPecas = cPecasNovo;
        const cMO = updates.custoMaoDeObra !== undefined ? Number(updates.custoMaoDeObra) : Number(ord.custoMaoDeObra || 0);
        const cTerc = updates.custoTerceiros !== undefined ? Number(updates.custoTerceiros) : Number(ord.custoTerceiros || 0);
        const cOutros = updates.custoOutros !== undefined ? Number(updates.custoOutros) : Number(ord.custoOutros || 0);
        const custoTotalNovo = cPecasNovo + cMO + cTerc + cOutros;
        updates.custo = custoTotalNovo;

        // Se a O.S já estava concluída e o custo variou, atualiza a diferença no patrimônio
        if ((ord.status === 'CONCLUIDA' || ord.status === 'Concluído') && ord.custo !== undefined && ord.custo !== custoTotalNovo) {
          const diffCusto = custoTotalNovo - Number(ord.custo || 0);
          if (ord.ativoId || ord.ativoTag) {
            try {
              let atRef: any = null;
              if (ord.ativoId) atRef = db.collection(COLS.PATRIMONIO).doc(ord.ativoId);
              else if (ord.ativoTag) {
                const qSnap = await db.collection(COLS.PATRIMONIO).where('tag', '==', ord.ativoTag).limit(1).get();
                if (!qSnap.empty) atRef = qSnap.docs[0].ref;
              }
              if (atRef) {
                const snapAt = await atRef.get();
                if (snapAt.exists) {
                  const custoAntigo = Number(snapAt.data()?.custoTotalManutencaoAcumulado || 0);
                  await atRef.set({
                    custoTotalManutencaoAcumulado: Math.max(0, custoAntigo + diffCusto)
                  }, { merge: true });
                }
              }
            } catch (err) {
              console.warn('[ManutencaoService] Erro ao ajustar custo do ativo após alteração de peças:', err);
            }
          }
        }
      }
    }

    const updateData = sanitizeFirestoreDoc({
      ...updates,
      atualizadoEm: new Date().toISOString()
    });

    const mergedOrdem = ord ? sanitizeFirestoreDoc({ ...ord, ...updateData }) : { id: docId, ...updateData };
    await saveCollectionDocToTurso(COLS.ORDENS, docId, mergedOrdem);

    try {
      const docRef = db.collection(COLS.ORDENS).doc(docId);
      await docRef.set(updateData, { merge: true });
    } catch (_) {}

    if (ord) {
      Object.assign(ord, updateData);
    }
    this.saveToCache();
    this.notify();
  }

  // Início Técnico do Atendimento da O.S (Grava data/hora de início e muda para Em Execução)
  public async iniciarOrdem(numeroOsOrId: number | string, tecnico: string): Promise<void> {
    const agora = new Date().toISOString();
    const id = String(numeroOsOrId);
    const ord = this.ordens.find(o => o.id === id || String(o.numeroOs) === id);
    const historicoAtual = ord?.historicoLogs ? [...ord.historicoLogs] : [];
    historicoAtual.push({
      id: `log-${Date.now()}-inicio`,
      dataHora: agora,
      usuario: tecnico,
      acao: 'Início Técnico do Atendimento',
      detalhes: `Técnico responsável "${tecnico}" iniciou o atendimento operacional da ordem.`,
      tipo: 'inicio'
    });

    await this.atualizarOrdem(numeroOsOrId, {
      status: 'EM_EXECUCAO',
      dataInicioAtendimento: agora,
      tecnicoResponsavel: tecnico,
      responsavel: tecnico,
      historicoLogs: historicoAtual
    }, tecnico);
  }

  // Encerramento Técnico da O.S com Baixa no Almoxarifado e Atualização no Ativo
  public async concluirOrdem(params: {
    numeroOsOrId: number | string;
    tecnicoResponsavel: string;
    acoesRealizadas: string;
    causaRaiz?: string;
    tempoParadaHoras?: number;
    custoMaoDeObra?: number;
    custoTerceiros?: number;
    custoOutros?: number;
    dataFechamento?: string;
    pecasUtilizadas?: any[];
    checklistExecucao?: any[];
    assinaturaTecnico?: any;
    assinaturaSupervisor?: any;
  }): Promise<OrdemServico> {
    const id = String(params.numeroOsOrId);
    const ord = this.ordens.find(o => o.id === id || String(o.numeroOs) === id);
    if (!ord) throw new Error(`O.S #${id} não encontrada.`);

    const pecasFinal = [...(params.pecasUtilizadas || ord.pecasUtilizadas || [])];
    let custoPecasCalculado = 0;

    // 1. Processa Baixa Automática de Peças no Almoxarifado
    for (let i = 0; i < pecasFinal.length; i++) {
      const p = pecasFinal[i];
      custoPecasCalculado += (Number(p.valorTotal) || (Number(p.quantidade) * Number(p.custoUnitario)) || 0);

      if (!p.baixadaNoAlmoxarifado && (p.itemId || p.codigo)) {
        try {
          await almoxarifadoService.registrarMovimentacao({
            area: 'armazem',
            itemId: p.itemId,
            codigo: p.codigo,
            tipo: 'SAIDA',
            quantidade: p.quantidade,
            usuario: params.tecnicoResponsavel,
            solicitante: ord.solicitante || params.tecnicoResponsavel,
            numeroOs: String(ord.numeroOs),
            equipamento: ord.equipamento,
            ativoTag: ord.ativoTag,
            ativoId: ord.ativoId,
            motivo: `Aplicação em O.S #${ord.numeroOs} - ${ord.equipamento}`,
            is_test: Boolean(ord.is_test)
          });
          p.baixadaNoAlmoxarifado = true;
        } catch (err: any) {
          console.warn(`[ManutencaoService] Aviso ao baixar peça [${p.codigo}] no Almoxarifado:`, err?.message);
        }
      }
    }

    const cPecas = custoPecasCalculado;
    const cMO = Number(params.custoMaoDeObra ?? ord.custoMaoDeObra ?? 0);
    const cTerc = Number(params.custoTerceiros ?? ord.custoTerceiros ?? 0);
    const cOutros = Number(params.custoOutros ?? ord.custoOutros ?? 0);
    const custoTotal = cPecas + cMO + cTerc + cOutros;
    const dataFech = params.dataFechamento || new Date().toISOString().split('T')[0];
    const tempoParada = Number(params.tempoParadaHoras ?? ord.tempoParadaHoras ?? 0);

    const historicoAtual = ord?.historicoLogs ? [...ord.historicoLogs] : [];
    historicoAtual.push({
      id: `log-${Date.now()}-conclusao`,
      dataHora: new Date().toISOString(),
      usuario: params.tecnicoResponsavel,
      acao: 'Conclusão e Fechamento da O.S',
      detalhes: `Ordem concluída. Ações: "${params.acoesRealizadas}". Causa: "${params.causaRaiz || ord.causaRaiz || 'Desgaste Natural por Uso'}". Custo total: R$ ${custoTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}. Downtime: ${tempoParada}h.`,
      tipo: 'conclusao'
    });

    const updateFinal: Partial<OrdemServico> = {
      status: 'CONCLUIDA',
      tecnicoResponsavel: params.tecnicoResponsavel,
      acoesRealizadas: params.acoesRealizadas,
      causaRaiz: params.causaRaiz || ord.causaRaiz,
      tempoParadaHoras: tempoParada,
      dataFechamento: dataFech,
      custoPecas: cPecas,
      custoMaoDeObra: cMO,
      custoTerceiros: cTerc,
      custoOutros: cOutros,
      custo: custoTotal,
      pecasUtilizadas: pecasFinal,
      checklistExecucao: params.checklistExecucao ?? ord.checklistExecucao,
      assinaturaTecnico: params.assinaturaTecnico ?? ord.assinaturaTecnico,
      assinaturaSupervisor: params.assinaturaSupervisor ?? ord.assinaturaSupervisor,
      historicoLogs: historicoAtual,
      atualizadoEm: new Date().toISOString(),
    };

    await this.atualizarOrdem(ord.id, updateFinal, params.tecnicoResponsavel);
    const ordemConcluida = { ...ord, ...updateFinal } as OrdemServico;

    // 2. Atualiza Indicadores do Ativo no Inventário Patrimonial (se vinculado)
    if (ord.ativoId || ord.ativoTag) {
      try {
        let ativoRef: any = null;
        let snap: any = null;

        if (ord.ativoId) {
          ativoRef = db.collection(COLS.PATRIMONIO).doc(ord.ativoId);
          snap = await ativoRef.get();
        }

        if ((!snap || !snap.exists) && ord.ativoTag) {
          const qSnap = await db.collection(COLS.PATRIMONIO).where('tag', '==', ord.ativoTag).limit(1).get();
          if (!qSnap.empty) {
            ativoRef = qSnap.docs[0].ref;
            snap = qSnap.docs[0];
          }
        }

        if (ativoRef && snap && snap.exists) {
          const dataAtivo = snap.data() as AssetRecord;
          const custoAntigo = Number(dataAtivo.custoTotalManutencaoAcumulado || 0);
          const totalOsAntigo = Number(dataAtivo.totalOsRealizadas || 0);
          const historicoIds = dataAtivo.historicoOsIds || [];

          if (!historicoIds.includes(ord.numeroOs)) {
            historicoIds.push(ord.numeroOs);
          }

          await ativoRef.set({
            custoTotalManutencaoAcumulado: custoAntigo + custoTotal,
            totalOsRealizadas: totalOsAntigo + 1,
            lastMaintenanceDate: dataFech,
            historicoOsIds: historicoIds,
            status: 'ATIVO',
          }, { merge: true });
        }
      } catch (err) {
        console.warn('[ManutencaoService] Falha ao atualizar dados no Inventário Patrimonial:', err);
      }
    }

    // 3. Emite Notificação de O.S Concluída
    try {
      notificationEngine.emitEvent({
        deduplicationKey: `os-concluida-${ord.numeroOs}`,
        tipo: 'os',
        prioridade: 'INFO',
        titulo: `O.S #${ord.numeroOs} Concluída`,
        mensagem: `O.S #${ord.numeroOs} de ${ord.equipamento} finalizada por ${params.tecnicoResponsavel}. Custo: R$ ${custoTotal.toFixed(2)}.`,
        modulo: 'ordens_servico',
        moduloLabel: 'Manutenção',
        entityType: 'os',
        entityId: String(ord.numeroOs),
        destinatarios: ['admin', 'manutencao'],
        targetView: 'ordens_servico',
      });
    } catch (err) {
      console.warn('[ManutencaoService] Erro ao emitir notificação de conclusão:', err);
    }

    return ordemConcluida;
  }

  // Adiciona Apontamento ou Evento de Auditoria / Log na O.S
  public async adicionarLogOrdem(numeroOsOrId: number | string, log: Omit<OsLogEntry, 'id' | 'dataHora'> & { dataHora?: string }): Promise<void> {
    const id = String(numeroOsOrId);
    let ord = this.ordens.find(o => o.id === id || String(o.numeroOs) === id);
    if (!ord) return;
    
    const novaEntrada: OsLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      dataHora: log.dataHora || new Date().toISOString(),
      usuario: log.usuario || 'Técnico',
      acao: log.acao,
      detalhes: log.detalhes || '',
      tipo: log.tipo || 'apontamento'
    };

    const historicoAtual = Array.isArray(ord.historicoLogs) ? [...ord.historicoLogs] : [];
    historicoAtual.push(novaEntrada);
    
    await this.atualizarOrdem(ord.id, {
      historicoLogs: historicoAtual
    }, log.usuario || 'Técnico');
  }

  /**
   * Ajusta consumo e custos de uma peça na O.S decorrente de devolução/estorno parcial ou total pelo Almoxarifado
   */
  public async ajustarCustoPecaPorEstorno(params: {
    numeroOs: string | number;
    itemIdOrCodigo: string;
    quantidadeDevolvida: number;
    valorDevolvido: number;
    usuario: string;
    motivo: string;
  }): Promise<void> {
    const osIdStr = String(params.numeroOs);
    const ord = this.ordens.find(o => o.id === osIdStr || String(o.numeroOs) === osIdStr);
    if (!ord) {
      console.warn(`[ManutencaoService] O.S #${params.numeroOs} não encontrada para ajuste de estorno.`);
      return;
    }

    const pecasAtuais = ord.pecasUtilizadas ? [...ord.pecasUtilizadas] : [];
    const itemIdx = pecasAtuais.findIndex(p => 
      (p.itemId && p.itemId === params.itemIdOrCodigo) || 
      (p.codigo && p.codigo === params.itemIdOrCodigo)
    );

    let pecaDesc = params.itemIdOrCodigo;
    if (itemIdx >= 0) {
      const peca = { ...pecasAtuais[itemIdx] };
      pecaDesc = peca.descricao || peca.codigo || pecaDesc;
      const qtdAtual = Number(peca.quantidade || 0);
      const novaQtd = Math.max(0, qtdAtual - params.quantidadeDevolvida);
      const custoUnit = Number(peca.custoUnitario || 0);
      peca.quantidade = novaQtd;
      peca.valorTotal = novaQtd * custoUnit;
      
      if (novaQtd === 0) {
        pecasAtuais.splice(itemIdx, 1);
      } else {
        pecasAtuais[itemIdx] = peca;
      }
    }

    // Recalcula custos da O.S
    const novoCustoPecas = pecasAtuais.reduce((acc, p) => acc + (Number(p.valorTotal) || (Number(p.quantidade) * Number(p.custoUnitario)) || 0), 0);
    const cMO = Number(ord.custoMaoDeObra || 0);
    const cTerc = Number(ord.custoTerceiros || 0);
    const cOutros = Number(ord.custoOutros || 0);
    const novoCustoTotal = novoCustoPecas + cMO + cTerc + cOutros;

    const novoLog: OsLogEntry = {
      id: `log-${Date.now()}-estorno`,
      dataHora: new Date().toISOString(),
      usuario: params.usuario,
      acao: 'Estorno de Peça pelo Almoxarifado',
      detalhes: `Devolução de ${params.quantidadeDevolvida} un de [${pecaDesc}] ao Almoxarifado. Motivo: ${params.motivo}. Abatimento de custo: R$ ${params.valorDevolvido.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}.`,
      tipo: 'peca'
    };

    const historicoAtual = Array.isArray(ord.historicoLogs) ? [...ord.historicoLogs] : [];
    historicoAtual.push(novoLog);

    await this.atualizarOrdem(ord.id, {
      pecasUtilizadas: pecasAtuais,
      custoPecas: novoCustoPecas,
      custo: novoCustoTotal,
      historicoLogs: historicoAtual,
    }, params.usuario, { skipAlmoxarifadoSync: true });

    // Se a O.S. já estava concluída e vinculada ao Patrimônio, ajusta o custo acumulado no Ativo
    if (ord.status === 'CONCLUIDA' && (ord.ativoId || ord.ativoTag)) {
      try {
        let ativoRef: any = null;
        let snap: any = null;

        if (ord.ativoId) {
          ativoRef = db.collection(COLS.PATRIMONIO).doc(ord.ativoId);
          snap = await ativoRef.get();
        }
        if ((!snap || !snap.exists) && ord.ativoTag) {
          const qSnap = await db.collection(COLS.PATRIMONIO).where('tag', '==', ord.ativoTag).limit(1).get();
          if (!qSnap.empty) {
            ativoRef = qSnap.docs[0].ref;
            snap = qSnap.docs[0];
          }
        }

        if (ativoRef && snap && snap.exists) {
          const dataAtivo = snap.data() as AssetRecord;
          const custoAntigo = Number(dataAtivo.custoTotalManutencaoAcumulado || 0);
          const novoCustoAcumulado = Math.max(0, custoAntigo - params.valorDevolvido);
          await ativoRef.set({
            custoTotalManutencaoAcumulado: novoCustoAcumulado,
          }, { merge: true });
        }
      } catch (patErr) {
        console.warn('[ManutencaoService] Falha ao ajustar custo no Inventário Patrimonial por estorno:', patErr);
      }
    }
  }

  public async excluirOrdem(numeroOsOrId: number | string, usuarioResponsavel = 'Sistema'): Promise<void> {
    const id = String(numeroOsOrId);
    const ord = this.ordens.find(o => o.id === id || String(o.numeroOs) === id);
    if (!ord) return;

    const nowIso = new Date().toISOString();
    await deleteCollectionDocFromTurso(COLS.ORDENS, ord.id);

    // Espelho legado opcional (sem bloquear caso Firestore esteja desabilitado)
    try {
      const ordRef = db.collection(COLS.ORDENS).doc(ord.id);
      await ordRef.set(sanitizeFirestoreDoc({
        excluido: true,
        status: 'CANCELADA',
        excluidoEm: nowIso,
        excluidoPor: usuarioResponsavel,
        atualizadoEm: nowIso,
      }), { merge: true });
      await ordRef.delete();
    } catch (_) {}

    // 2. Regra de Estorno Automático no Almoxarifado:
    // Devolve ao estoque disponível qualquer peça cuja baixa tenha sido efetivada
    const pecasBaixadas = (ord.pecasUtilizadas || []).filter(p => p.baixadaNoAlmoxarifado);
    for (const p of pecasBaixadas) {
      try {
        await almoxarifadoService.registrarMovimentacao({
          area: 'armazem',
          itemId: p.itemId,
          codigo: p.codigo,
          tipo: 'ENTRADA',
          quantidade: p.quantidade,
          usuario: usuarioResponsavel,
          numeroOs: String(ord.numeroOs),
          equipamento: ord.equipamento,
          ativoTag: ord.ativoTag,
          ativoId: ord.ativoId,
          motivo: `Estorno por exclusão da O.S #${ord.numeroOs} - ${ord.equipamento}`,
          is_test: Boolean(ord.is_test)
        });
      } catch (err: any) {
        console.warn(`[ManutencaoService] Falha ao estornar peça ${p.codigo} no Almoxarifado:`, err?.message);
      }
    }

    // 3. Se a O.S estava concluída, reverte contadores e custos no Inventário Patrimonial
    if (ord.status === 'CONCLUIDA' || ord.status === 'Concluído') {
      await this.reverterIndicadoresAtivoPatrimonial(ord);
    }

    // 4. Atualiza cache local e notifica os ouvintes
    this.ordens = this.ordens.filter(o => o.id !== ord.id);
    this.saveToCache();
    this.notify();
  }

  // --- GESTÃO DE PREVENTIVAS ---

  public async criarPlanoPreventivo(dados: Omit<PlanoPreventiva, 'id' | 'criadoEm'>): Promise<PlanoPreventiva> {
    const id = `prev_${Date.now()}`;
    const now = new Date().toISOString();

    const novoPlano: PlanoPreventiva = {
      ...dados,
      id,
      criadoEm: now,
      atualizadoEm: now,
      ativo: dados.ativo ?? true,
    };

    await saveCollectionDocToTurso(COLS.PREVENTIVAS, id, sanitizeFirestoreDoc(novoPlano));
    try {
      await db.collection(COLS.PREVENTIVAS).doc(id).set(novoPlano, { merge: true });
    } catch (_) {}
    this.preventivas.unshift(novoPlano);
    this.saveToCache();
    this.notify();

    return novoPlano;
  }

  public async atualizarPlanoPreventivo(id: string, updates: Partial<PlanoPreventiva>): Promise<void> {
    const plano = this.preventivas.find(p => p.id === id);
    if (!plano) throw new Error('Plano preventivo não encontrado.');

    const updateData = {
      ...updates,
      atualizadoEm: new Date().toISOString()
    };

    const mergedPlano = sanitizeFirestoreDoc({ ...plano, ...updateData });
    await saveCollectionDocToTurso(COLS.PREVENTIVAS, id, mergedPlano);
    try {
      await db.collection(COLS.PREVENTIVAS).doc(id).set(updateData, { merge: true });
    } catch (_) {}
    Object.assign(plano, updateData);
    this.saveToCache();
    this.notify();
  }

  public async excluirPlanoPreventivo(id: string): Promise<void> {
    await deleteCollectionDocFromTurso(COLS.PREVENTIVAS, id);
    try {
      await db.collection(COLS.PREVENTIVAS).doc(id).delete();
    } catch (_) {}
    this.preventivas = this.preventivas.filter(p => p.id !== id);
    this.saveToCache();
    this.notify();
  }

  // Gerar O.S Preventiva com 1 clique a partir de um Plano
  public async gerarOsDePlano(planoId: string, solicitante = 'Sistema de Manutenção'): Promise<OrdemServico> {
    const plano = this.preventivas.find(p => p.id === planoId);
    if (!plano) throw new Error('Plano preventivo não encontrado.');

    const checklistTxt = plano.checklist && plano.checklist.length > 0 
      ? `\n\nChecklist da Revisão:\n` + plano.checklist.map((item, idx) => `[ ] ${idx + 1}. ${item}`).join('\n')
      : '';

    const novaOs = await this.criarOrdem({
      dataAbertura: new Date().toISOString().split('T')[0],
      departamento: plano.departamento || 'Armazém',
      equipamento: plano.ativoNome || plano.ativoDescricao || plano.titulo,
      equipamentoTag: plano.ativoTag,
      ativoId: plano.ativoId,
      ativoTag: plano.ativoTag,
      ativoDescricao: plano.ativoDescricao,
      tipoManutencao: 'Preventiva',
      prioridade: 'Média',
      solicitante,
      descricaoOcorrencia: `Execução Periódica: ${plano.titulo}\n${plano.descricao || ''}${checklistTxt}`,
      status: 'ABERTA',
      planoPreventivoId: plano.id,
      custo: 0,
    });

    // Recalcula próxima data de execução do plano
    const dias = plano.periodicidadeDias || (
      plano.periodicidade === 'Diária' ? 1 :
      plano.periodicidade === 'Semanal' ? 7 :
      plano.periodicidade === 'Quinzenal' ? 15 :
      plano.periodicidade === 'Bimestral' ? 60 :
      plano.periodicidade === 'Trimestral' ? 90 :
      plano.periodicidade === 'Semestral' ? 180 :
      plano.periodicidade === 'Anual' ? 365 : 30
    );

    const hoje = new Date();
    const proxima = new Date(hoje.getTime() + (dias * 24 * 60 * 60 * 1000));
    await this.atualizarPlanoPreventivo(plano.id, {
      ultimaExecucao: hoje.toISOString().split('T')[0],
      proximaExecucao: proxima.toISOString().split('T')[0],
    });

    return novaOs;
  }

  // Alias para 1-clique
  public async gerarOsPreventiva(planoId: string, solicitante = 'Sistema de Manutenção'): Promise<OrdemServico> {
    return this.gerarOsDePlano(planoId, solicitante);
  }

  // Salvar ou Criar Plano
  public async salvarPlanoPreventivo(plano: Partial<PlanoPreventiva> & { id?: string; titulo: string }): Promise<PlanoPreventiva> {
    if (plano.id) {
      await this.atualizarPlanoPreventivo(plano.id, plano);
      return this.preventivas.find(p => p.id === plano.id) || (plano as PlanoPreventiva);
    } else {
      return this.criarPlanoPreventivo(plano as any);
    }
  }

  // --- Tipos de Manutenção Customizáveis ---
  public async fetchTiposManutencao(): Promise<string[]> {
    try {
      const tursoDoc = await fetchCollectionDocFromTurso<any>('system_config', 'tipos_manutencao');
      if (tursoDoc && Array.isArray(tursoDoc.tipos) && tursoDoc.tipos.length > 0) {
        const list = tursoDoc.tipos as string[];
        localStorage.setItem('talos_tipos_manutencao', JSON.stringify(list));
        return list;
      }
    } catch (err) {
      console.warn('[ManutencaoService] Erro ao buscar tipos_manutencao do Turso:', err);
    }
    try {
      const cached = localStorage.getItem('talos_tipos_manutencao');
      if (cached) return JSON.parse(cached);
    } catch (_) {}
    return TIPOS_MANUTENCAO_PADRAO;
  }

  public async salvarTiposManutencao(novosTipos: string[]): Promise<void> {
    const limpos = Array.from(new Set(novosTipos.map(t => t.trim()).filter(Boolean)));
    const docPayload = {
      id: 'tipos_manutencao',
      tipos: limpos,
      atualizadoEm: new Date().toISOString()
    };
    await saveCollectionDocToTurso('system_config', 'tipos_manutencao', docPayload);
    try {
      await db.collection('system_config').doc('tipos_manutencao').set(docPayload, { merge: true });
    } catch (_) {}
    try {
      localStorage.setItem('talos_tipos_manutencao', JSON.stringify(limpos));
    } catch (_) {}
  }

  // --- IMPORTAÇÃO EM LOTE DE ORDENS DE SERVIÇO VIA PLANILHA ---
  public async importarOrdensEmLote(
    novasOrdens: OrdemServico[], 
    mode: 'append' | 'replace' = 'append'
  ): Promise<void> {
    if (!novasOrdens || novasOrdens.length === 0) return;

    const nowIso = new Date().toISOString();

    // 1. Se for modo replace, remove as ordens anteriores do Turso
    if (mode === 'replace' && this.ordens.length > 0) {
      for (const o of this.ordens) {
        await deleteCollectionDocFromTurso(COLS.ORDENS, o.id);
      }
      this.ordens = [];
    }

    // 2. Grava as novas ordens no Turso em lote
    await batchSaveCollectionDocsToTurso(
      COLS.ORDENS,
      novasOrdens.map(ordem => ({
        docId: ordem.id,
        payload: sanitizeFirestoreDoc(ordem)
      }))
    );

    // 3. Atualiza sequenciador mestre para o maior número encontrado + 1
    const allNums = [
      ...novasOrdens.map(o => o.numeroOs || 0), 
      ...(mode === 'append' ? this.ordens.map(o => o.numeroOs || 0) : [])
    ].filter(n => typeof n === 'number' && !isNaN(n) && n > 0);
    const maxNum = allNums.length > 0 ? Math.max(...allNums) : 1;

    void saveCollectionDocToTurso('system_config', 'sequenciador_os', {
      id: 'sequenciador_os',
      proximoNumero: maxNum + 1,
      ultimoNumero: maxNum,
      atualizadoEm: nowIso
    });

    // 4. Atualiza memória local e cache
    if (mode === 'replace') {
      this.ordens = [...novasOrdens];
    } else {
      const copy = [...this.ordens];
      for (const n of novasOrdens) {
        const idx = copy.findIndex(o => o.id === n.id);
        if (idx >= 0) copy[idx] = n;
        else copy.push(n);
      }
      this.ordens = copy;
    }
    this.ordens.sort((a, b) => (b.numeroOs || 0) - (a.numeroOs || 0));
    this.saveToCache();
    this.notify();

    // Notificação
    try {
      notificationEngine.emitEvent({
        deduplicationKey: `os-import-${Date.now()}`,
        tipo: 'os',
        prioridade: 'INFO',
        titulo: `Importação de O.S: ${novasOrdens.length} Ordens Salvas`,
        mensagem: `${novasOrdens.length} Ordens de Serviço foram importadas com sucesso via planilha (${mode === 'replace' ? 'Substituição' : 'Acréscimo'}).`,
        modulo: 'ordens_servico',
        moduloLabel: 'Manutenção',
        entityType: 'os',
        entityId: String(novasOrdens[0]?.numeroOs || Date.now()),
        destinatarios: ['admin', 'manutencao'],
        targetView: 'ordens_servico',
      });
    } catch (_) {}
  }

  // --- Controle do Modal Global Flutuante de Abertura de O.S ---
  private novaOsModalListeners: Set<(state: { isOpen: boolean; ativoTag?: string }) => void> = new Set();
  private novaOsModalState: { isOpen: boolean; ativoTag?: string } = { isOpen: false };

  public subscribeNovaOsModal(cb: (state: { isOpen: boolean; ativoTag?: string }) => void): () => void {
    this.novaOsModalListeners.add(cb);
    try {
      cb(this.novaOsModalState);
    } catch (err) {
      console.error('[ManutencaoService] Erro ao emitir estado inicial do modal:', err);
    }
    return () => this.novaOsModalListeners.delete(cb);
  }

  public openNovaOsModal(ativoTag?: string) {
    this.novaOsModalState = { isOpen: true, ativoTag };
    this.novaOsModalListeners.forEach(cb => {
      try { cb(this.novaOsModalState); } catch (e) { console.error(e); }
    });
  }

  public closeNovaOsModal() {
    this.novaOsModalState = { isOpen: false };
    this.novaOsModalListeners.forEach(cb => {
      try { cb(this.novaOsModalState); } catch (e) { console.error(e); }
    });
  }

  /**
   * Expurgador seguro de Ordens de Serviço de teste/homologação.
   * Preserva equipamentos mestres cadastrados, setores, preventivas e histórico legítimo.
   * Recalcula o sequenciador mestre para max(legitimate_os) + 1.
   */
  public async expurgarOrdensDeTeste(confirmacao: string, userRole?: string): Promise<{ ordensRemovidas: number; novoSequenciador: number }> {
    if (confirmacao !== 'CONFIRMAR') {
      throw new Error("Operação cancelada: para executar o expurgo de O.S de teste é obrigatório digitar 'CONFIRMAR'.");
    }
    if (userRole && userRole !== 'admin') {
      throw new Error('Acesso negado: apenas administradores possuem privilégios para expurgar Ordens de Serviço.');
    }

    const ordensParaExcluir: OrdemServico[] = [];
    this.ordens.forEach(o => {
      const isTestFlag = o.is_test === true;
      const isTestDesc = /TESTE|MOCK|HOMOLOGACAO|DEMO/i.test(o.descricao || '') ||
                         /TESTE|MOCK|HOMOLOGACAO|DEMO/i.test(o.titulo || '') ||
                         /TESTE|MOCK|HOMOLOGACAO|DEMO/i.test(o.descricaoOcorrencia || '');
      const isTestEquipment = /TESTE|MOCK|DEMO/i.test(o.equipamento || '') || /TESTE|MOCK/i.test(o.ativoTag || '');
      if (isTestFlag || isTestDesc || isTestEquipment) {
        ordensParaExcluir.push(o);
      }
    });

    const chunkSize = 400;
    for (let i = 0; i < ordensParaExcluir.length; i += chunkSize) {
      const chunk = ordensParaExcluir.slice(i, i + chunkSize);
      const batch = db.batch();
      chunk.forEach(o => batch.delete(db.collection(COLS.ORDENS).doc(o.id)));
      await batch.commit();
    }

    const idsExcluidos = new Set(ordensParaExcluir.map(o => o.id));
    this.ordens = this.ordens.filter(o => !idsExcluidos.has(o.id));

    // Recalcula sequenciador para a maior OS legítima + 1
    const legNums = this.ordens
      .map(o => o.numeroOs)
      .filter((n): n is number => typeof n === 'number' && !isNaN(n) && n > 0);
    const maxNum = legNums.length > 0 ? Math.max(...legNums) : 1;
    const proximoNum = maxNum + 1;

    try {
      await db.collection('system_config').doc('sequenciador_os').set({
        proximoNumero: proximoNum,
        ultimoNumero: maxNum,
        atualizadoEm: new Date().toISOString(),
        higienizadoEm: new Date().toISOString()
      }, { merge: true });
    } catch (_) {}

    this.saveToCache();
    this.notify();

    return { ordensRemovidas: ordensParaExcluir.length, novoSequenciador: proximoNum };
  }

  public async clearAllData(confirmacao?: string): Promise<void> {
    if (confirmacao !== 'CONFIRMAR') {
      console.warn('[ManutencaoService] Tentativa de clearAllData ignorada: requer confirmação explícita CONFIRMAR.');
      return;
    }
    try {
      localStorage.setItem(LOCAL_STORAGE_PREFIX + 'cleared', 'true');
      localStorage.removeItem(LOCAL_STORAGE_PREFIX + 'ordens');
      localStorage.removeItem(LOCAL_STORAGE_PREFIX + 'preventivas');

      this.ordens = [];
      this.preventivas = [];

      const deleteCollection = async (colName: string) => {
        const snap = await db.collection(colName).get();
        const chunkSize = 400;
        for (let i = 0; i < snap.docs.length; i += chunkSize) {
          const chunk = snap.docs.slice(i, i + chunkSize);
          const batch = db.batch();
          chunk.forEach(doc => batch.delete(doc.ref));
          await batch.commit();
        }
      };

      await Promise.all([
        deleteCollection(COLS.ORDENS),
        deleteCollection(COLS.PREVENTIVAS)
      ]);

      this.saveToCache();
      this.notify();
    } catch (err) {
      console.error('[ManutencaoService] Erro ao limpar dados:', err);
    }
  }
}

export const TIPOS_MANUTENCAO_PADRAO: string[] = [
  'Preventiva',
  'Corretiva',
  'Preditiva',
  'Emergencial',
  'Manutenção de Processo',
  'Predial',
  'Instalação / Melhoria'
];

export const manutencaoService = new ManutencaoService();

