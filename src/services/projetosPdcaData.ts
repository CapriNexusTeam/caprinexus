// src/services/projetosPdcaData.ts
// Camada Oficial de Dados, Persistência no Firestore, Regras de Acesso e Notificações do PDCA

import { db, auth } from './firebaseConfig';
import {
  ProjetoPdca,
  AtividadePdca,
  IndicadorPdca,
  MedicaoPdca,
  PdcaFase,
  IndicadorSentido,
  IndicadorFrequencia,
  ProjetoPrioridade
} from '../types/projetosPdcaTypes';
import { AppUser } from '../types';
import { isMasterAdmin } from '../rbac';
import { getBusinessDateStr, calcularProximaMedicao, isAtividadeValida, isAtividadeConcluida } from './projetosPdcaCalculos';
import { notificationEngine } from './notificationEngine';

const STORAGE_PROJETOS_KEY = 'capri_projetos_pdca_cache_v1';
const STORAGE_ATIVIDADES_KEY = 'capri_projetos_atividades_cache_v1';
const STORAGE_INDICADORES_KEY = 'capri_projetos_indicadores_cache_v1';
const STORAGE_MEDICOES_KEY = 'capri_projetos_medicoes_cache_v1';

// -------------------------------------------------------------
// VERIFICAÇÃO DE PERMISSÕES DE NEGÓCIO (SEÇÃO 3 DO ESCOPO)
// -------------------------------------------------------------

/**
 * Verifica se o usuário tem privilégio administrativo amplo (Wilianjcr ou Admin do sistema).
 */
export function isUserAdminOrWilian(user: AppUser | null | undefined): boolean {
  if (!user) return false;
  return user.role === 'admin' || isMasterAdmin(user);
}

/**
 * Qualquer usuário autenticado com acesso ao módulo pode criar projetos.
 */
export function canCreateProject(user: AppUser | null | undefined): boolean {
  return Boolean(user && user.id);
}

/**
 * O criador administra o projeto. O responsável principal pode atualizar sob sua responsabilidade.
 * Wilian e administradores podem editar qualquer projeto.
 */
export function canEditProjectDetails(user: AppUser | null | undefined, project: ProjetoPdca): boolean {
  if (!user) return false;
  if (isUserAdminOrWilian(user)) return true;
  if (project.criadorId === user.id) return true;
  if (project.responsavelId === user.id) return true;
  return false;
}

/**
 * REGRA CRÍTICA ESTRITA (Seção 3):
 * "Somente o criador do projeto pode atribuir ou trocar responsáveis, inclusive nas atividades
 * e indicadores. Essa restrição também se aplica aos administradores."
 */
export function canChangeResponsibles(user: AppUser | null | undefined, project: ProjetoPdca): boolean {
  if (!user) return false;
  // Apenas o criador real!
  if (project.criadorId === user.id) return true;
  if (project.criadorEmail && user.email && project.criadorEmail.trim().toLowerCase() === user.email.trim().toLowerCase()) {
    return true;
  }
  return false;
}

/**
 * Permissão de edição de uma atividade PDCA.
 */
export function canEditAtividade(
  user: AppUser | null | undefined,
  project: ProjetoPdca,
  atividade: AtividadePdca
): boolean {
  if (!user) return false;
  if (isUserAdminOrWilian(user)) return true;
  if (project.criadorId === user.id) return true;
  if (project.responsavelId === user.id) return true;
  if (atividade.responsavelId === user.id) return true;
  return false;
}

/**
 * Permissão de edição e lançamento de medições de um indicador PDCA.
 */
export function canEditIndicador(
  user: AppUser | null | undefined,
  project: ProjetoPdca,
  indicador: IndicadorPdca
): boolean {
  if (!user) return false;
  if (isUserAdminOrWilian(user)) return true;
  if (project.criadorId === user.id) return true;
  if (project.responsavelId === user.id) return true;
  if (indicador.responsavelId === user.id) return true;
  return false;
}

/**
 * Permissão de exclusão de projeto: criador ou admin.
 */
export function canDeleteProject(user: AppUser | null | undefined, project: ProjetoPdca): boolean {
  if (!user) return false;
  if (isUserAdminOrWilian(user)) return true;
  if (project.criadorId === user.id) return true;
  return false;
}

// -------------------------------------------------------------
// GERADOR ATÔMICO DE CÓDIGOS SEQUENCIAIS (PRJ-001, PRJ-002, ...)
// -------------------------------------------------------------
export async function getNextProjetoCodigo(): Promise<string> {
  const counterRef = db.collection('projetos_pdca_counters').doc('main');
  let nextNum = 1;

  try {
    await db.runTransaction(async (transaction) => {
      const doc = await transaction.get(counterRef);
      if (!doc.exists) {
        // Busca o maior número existente para evitar colisão
        const snap = await db.collection('projetos_pdca').get();
        let maxExisting = 0;
        snap.docs.forEach((d) => {
          const cod = (d.data().codigo || '') as string;
          const match = cod.match(/^PRJ-(\d+)$/i);
          if (match) {
            const num = parseInt(match[1], 10);
            if (num > maxExisting) maxExisting = num;
          }
        });
        nextNum = Math.max(1, maxExisting + 1);
        transaction.set(counterRef, {
          lastNumber: nextNum,
          updatedAt: new Date().toISOString()
        });
      } else {
        const cur = (doc.data()?.lastNumber || 0) as number;
        nextNum = cur + 1;
        transaction.update(counterRef, {
          lastNumber: nextNum,
          updatedAt: new Date().toISOString()
        });
      }
    });
  } catch (err) {
    console.warn('[ProjetosPDCA] Fallback de numeração atômica:', err);
    // Fallback: consulta direta no banco
    const snap = await db.collection('projetos_pdca').get();
    let maxExisting = 0;
    snap.docs.forEach((d) => {
      const cod = (d.data().codigo || '') as string;
      const match = cod.match(/^PRJ-(\d+)$/i);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxExisting) maxExisting = num;
      }
    });
    nextNum = maxExisting + 1;
  }

  // PRJ-000 é reservado para o demonstrativo; números reais iniciam em 1
  return `PRJ-${String(nextNum).padStart(3, '0')}`;
}

// -------------------------------------------------------------
// SEED IDEMPOTENTE DO PROJETO DEMONSTRATIVO (PRJ-000)
// -------------------------------------------------------------
export async function ensureDemonstrativoProjeto(currentUser?: AppUser): Promise<void> {
  const demoProjectId = 'demo_prj_000';
  const docRef = db.collection('projetos_pdca').doc(demoProjectId);

  try {
    // Se não há usuário autenticado no Firebase, não tenta consultar ou gravar para evitar aviso de permissão
    if (!auth.currentUser) {
      return;
    }

    // Se já verificamos nesta sessão de navegação, evita consulta desnecessária
    try {
      if (sessionStorage.getItem('capri_demo_prj_000_verified') === 'true') {
        return;
      }
    } catch (_) {}

    const docSnap = await docRef.get();
    if (docSnap.exists) {
      try {
        sessionStorage.setItem('capri_demo_prj_000_verified', 'true');
      } catch (_) {}
      return; // Já inicializado
    }

    // Se o usuário atual não tem privilégio de criação, não tenta gravar
    if (currentUser && !canCreateProject(currentUser)) {
      return;
    }

    const agora = new Date().toISOString();
    const demoProjeto: ProjetoPdca = {
      id: demoProjectId,
      codigo: 'PRJ-000',
      nome: 'Redução de Perdas na Embalagem (Demonstrativo)',
      descricaoProblema: 'Alto índice de sacarias e insumos danificados no processo de paletização e movimentação interna.',
      objetivo: 'Reduzir o descarte e retrabalho de sacarias avariadas de 4,5% para menos de 1,5% ao mês.',
      area: 'Operações Armazém',
      prioridade: 'Média',
      responsavelId: 'demo_user',
      responsavelNome: 'Gestor Demonstrativo',
      responsavelEmail: 'demonstrativo@capricorniocoffees.com.br',
      criadorId: 'demo_user',
      criadorNome: 'Sistema Capri Nexus',
      criadorEmail: 'sistema@capricorniocoffees.com.br',
      dataInicio: '2026-10-01',
      prazoFinal: '2026-12-15',
      status: 'Em andamento',
      isDemonstrativo: true,
      historico: [
        {
          id: 'h_demo_1',
          dataHora: '2026-10-01T08:00:00Z',
          usuarioId: 'demo_user',
          usuarioNome: 'Sistema Capri Nexus',
          acao: 'Projeto demonstrativo inicializado para orientação da equipe.'
        }
      ],
      criadoEm: '2026-10-01T08:00:00Z',
      atualizadoEm: agora
    };

    const batch = db.batch();
    batch.set(docRef, demoProjeto);

    // Atividades nas 4 fases (P, D, C, A)
    const ativsDemo: AtividadePdca[] = [
      {
        id: 'demo_ativ_p',
        projetoId: demoProjectId,
        projetoCodigo: 'PRJ-000',
        fase: 'P',
        descricao: 'Mapeamento das causas de rompimento de sacas com diagrama de Ishikawa',
        responsavelId: 'demo_user',
        responsavelNome: 'Gestor Demonstrativo',
        prioridade: 'Alta',
        dataInicio: '2026-10-01',
        prazo: '2026-10-10',
        dataConclusao: '2026-10-09',
        status: 'Concluída',
        comoExecutar: 'Reunir equipe de armazém e operadores de empilhadeira para elencar fatores 6M.',
        isDemonstrativo: true,
        historico: [{ id: 'h_p', dataHora: '2026-10-09T16:00:00Z', usuarioId: 'demo', usuarioNome: 'Gestor Demonstrativo', acao: 'Atividade concluída.' }],
        criadoEm: '2026-10-01T08:00:00Z',
        atualizadoEm: '2026-10-09T16:00:00Z'
      },
      {
        id: 'demo_ativ_d',
        projetoId: demoProjectId,
        projetoCodigo: 'PRJ-000',
        fase: 'D',
        descricao: 'Treinamento dos operadores de paletização e ajuste de tensão do filme stretch',
        responsavelId: 'demo_user',
        responsavelNome: 'Gestor Demonstrativo',
        prioridade: 'Alta',
        dataInicio: '2026-10-11',
        prazo: '2026-10-25',
        dataConclusao: '2026-10-24',
        status: 'Concluída',
        comoExecutar: 'Realizar treinamento prático na máquina envolvedora de pallets.',
        isDemonstrativo: true,
        historico: [{ id: 'h_d', dataHora: '2026-10-24T17:00:00Z', usuarioId: 'demo', usuarioNome: 'Gestor Demonstrativo', acao: 'Atividade concluída.' }],
        criadoEm: '2026-10-01T08:00:00Z',
        atualizadoEm: '2026-10-24T17:00:00Z'
      },
      {
        id: 'demo_ativ_c',
        projetoId: demoProjectId,
        projetoCodigo: 'PRJ-000',
        fase: 'C',
        descricao: 'Acompanhamento semanal de sacas descartadas e auditoria de pallets',
        responsavelId: 'demo_user',
        responsavelNome: 'Gestor Demonstrativo',
        prioridade: 'Média',
        dataInicio: '2026-10-26',
        prazo: '2026-11-20',
        status: 'Em andamento',
        comoExecutar: 'Conferência visual nas docas de carregamento e armazém de café cru.',
        isDemonstrativo: true,
        historico: [],
        criadoEm: '2026-10-01T08:00:00Z',
        atualizadoEm: agora
      },
      {
        id: 'demo_ativ_a',
        projetoId: demoProjectId,
        projetoCodigo: 'PRJ-000',
        fase: 'A',
        descricao: 'Padronização do POP de cintamento e paletização de café rebeneficiado',
        responsavelId: 'demo_user',
        responsavelNome: 'Gestor Demonstrativo',
        prioridade: 'Média',
        dataInicio: '2026-11-21',
        prazo: '2026-12-10',
        status: 'Não iniciada',
        comoExecutar: 'Redigir instrução de trabalho oficial e colher assinaturas dos líderes.',
        isDemonstrativo: true,
        historico: [],
        criadoEm: '2026-10-01T08:00:00Z',
        atualizadoEm: agora
      }
    ];

    ativsDemo.forEach(a => {
      batch.set(db.collection('projetos_pdca_atividades').doc(a.id), a);
    });

    // 2 Indicadores
    const ind1Id = 'demo_ind_1';
    const ind1: IndicadorPdca = {
      id: ind1Id,
      projetoId: demoProjectId,
      projetoCodigo: 'PRJ-000',
      nome: 'Índice de Avarias de Sacaria',
      unidade: '%',
      sentido: 'Menor é melhor',
      linhaDeBase: 4.5,
      meta: 1.5,
      frequencia: 'Semanal',
      responsavelId: 'demo_user',
      responsavelNome: 'Gestor Demonstrativo',
      dataInicioAcompanhamento: '2026-10-01',
      orientacoes: 'Percentual de sacas avariadas dividido pelo total movimentado na semana.',
      isDemonstrativo: true,
      criadoEm: '2026-10-01T08:00:00Z',
      atualizadoEm: agora
    };

    const ind2Id = 'demo_ind_2';
    const ind2: IndicadorPdca = {
      id: ind2Id,
      projetoId: demoProjectId,
      projetoCodigo: 'PRJ-000',
      nome: 'Aderência ao POP de Paletização',
      unidade: '%',
      sentido: 'Maior é melhor',
      linhaDeBase: 60,
      meta: 95,
      frequencia: 'Quinzenal',
      responsavelId: 'demo_user',
      responsavelNome: 'Gestor Demonstrativo',
      dataInicioAcompanhamento: '2026-10-01',
      orientacoes: 'Nota da auditoria interna de conformidade de pallets.',
      isDemonstrativo: true,
      criadoEm: '2026-10-01T08:00:00Z',
      atualizadoEm: agora
    };

    batch.set(db.collection('projetos_pdca_indicadores').doc(ind1Id), ind1);
    batch.set(db.collection('projetos_pdca_indicadores').doc(ind2Id), ind2);

    // Medições demonstrativas
    const medDemo: MedicaoPdca[] = [
      {
        id: 'demo_med_1',
        indicadorId: ind1Id,
        projetoId: demoProjectId,
        projetoCodigo: 'PRJ-000',
        dataMedicao: '2026-10-08',
        valor: 4.2,
        observacoes: 'Início dos apontamentos nas docas.',
        autorId: 'demo_user',
        autorNome: 'Gestor Demonstrativo',
        criadoEm: '2026-10-08T18:00:00Z',
        isDemonstrativo: true
      },
      {
        id: 'demo_med_2',
        indicadorId: ind1Id,
        projetoId: demoProjectId,
        projetoCodigo: 'PRJ-000',
        dataMedicao: '2026-10-15',
        valor: 3.1,
        observacoes: 'Primeiros efeitos do ajuste do filme stretch.',
        autorId: 'demo_user',
        autorNome: 'Gestor Demonstrativo',
        criadoEm: '2026-10-15T18:00:00Z',
        isDemonstrativo: true
      },
      {
        id: 'demo_med_3',
        indicadorId: ind1Id,
        projetoId: demoProjectId,
        projetoCodigo: 'PRJ-000',
        dataMedicao: '2026-10-22',
        valor: 2.3,
        observacoes: 'Melhora consistente após treinamento operacional.',
        autorId: 'demo_user',
        autorNome: 'Gestor Demonstrativo',
        criadoEm: '2026-10-22T18:00:00Z',
        isDemonstrativo: true
      }
    ];

    medDemo.forEach(m => {
      batch.set(db.collection('projetos_pdca_medicoes').doc(m.id), m);
    });

    await batch.commit();
    try {
      sessionStorage.setItem('capri_demo_prj_000_verified', 'true');
    } catch (_) {}
    console.log('[ProjetosPDCA] Projeto demonstrativo PRJ-000 inicializado com sucesso.');
  } catch (err: any) {
    console.warn('[ProjetosPDCA] Aviso ao inicializar demonstrativo (não impeditivo):', err?.message || err);
  }
}

// -------------------------------------------------------------
// ASSINATURAS EM TEMPO REAL E CARREGAMENTO
// -------------------------------------------------------------

export function subscribeProjetosPdca(
  callback: (projetos: ProjetoPdca[]) => void,
  onError?: (error: any) => void
): () => void {
  // Inicialização prévia a partir do cache local
  try {
    const raw = localStorage.getItem(STORAGE_PROJETOS_KEY);
    if (raw) {
      callback(JSON.parse(raw));
    }
  } catch (_) {}

  // Listener Firestore
  const unsub = db.collection('projetos_pdca').onSnapshot(
    (snap) => {
      const list: ProjetoPdca[] = snap.docs.map((d) => ({
        id: d.id,
        ...d.data()
      })) as ProjetoPdca[];

      // Ordenação: primeiro projetos reais mais recentes, demonstrativo preservado
      list.sort((a, b) => {
        if (a.codigo === 'PRJ-000') return 1;
        if (b.codigo === 'PRJ-000') return -1;
        return (b.codigo || '').localeCompare(a.codigo || '');
      });

      try {
        localStorage.setItem(STORAGE_PROJETOS_KEY, JSON.stringify(list));
      } catch (_) {}

      callback(list);
    },
    (err) => {
      console.warn('[ProjetosPDCA] Erro no listener de projetos:', err);
      if (onError) onError(err);
    }
  );

  return unsub;
}

export function subscribeAtividadesPdca(
  callback: (atividades: AtividadePdca[]) => void,
  onError?: (error: any) => void
): () => void {
  try {
    const raw = localStorage.getItem(STORAGE_ATIVIDADES_KEY);
    if (raw) callback(JSON.parse(raw));
  } catch (_) {}

  const unsub = db.collection('projetos_pdca_atividades').onSnapshot(
    (snap) => {
      const list: AtividadePdca[] = snap.docs.map((d) => ({
        id: d.id,
        ...d.data()
      })) as AtividadePdca[];

      try {
        localStorage.setItem(STORAGE_ATIVIDADES_KEY, JSON.stringify(list));
      } catch (_) {}

      callback(list);
    },
    (err) => {
      console.warn('[ProjetosPDCA] Erro no listener de atividades:', err);
      if (onError) onError(err);
    }
  );

  return unsub;
}

export function subscribeIndicadoresPdca(
  callback: (indicadores: IndicadorPdca[]) => void,
  onError?: (error: any) => void
): () => void {
  try {
    const raw = localStorage.getItem(STORAGE_INDICADORES_KEY);
    if (raw) callback(JSON.parse(raw));
  } catch (_) {}

  const unsub = db.collection('projetos_pdca_indicadores').onSnapshot(
    (snap) => {
      const list: IndicadorPdca[] = snap.docs.map((d) => ({
        id: d.id,
        ...d.data()
      })) as IndicadorPdca[];

      try {
        localStorage.setItem(STORAGE_INDICADORES_KEY, JSON.stringify(list));
      } catch (_) {}

      callback(list);
    },
    (err) => {
      console.warn('[ProjetosPDCA] Erro no listener de indicadores:', err);
      if (onError) onError(err);
    }
  );

  return unsub;
}

export function subscribeMedicoesPdca(
  callback: (medicoes: MedicaoPdca[]) => void,
  onError?: (error: any) => void
): () => void {
  try {
    const raw = localStorage.getItem(STORAGE_MEDICOES_KEY);
    if (raw) callback(JSON.parse(raw));
  } catch (_) {}

  const unsub = db.collection('projetos_pdca_medicoes').onSnapshot(
    (snap) => {
      const list: MedicaoPdca[] = snap.docs.map((d) => ({
        id: d.id,
        ...d.data()
      })) as MedicaoPdca[];

      try {
        localStorage.setItem(STORAGE_MEDICOES_KEY, JSON.stringify(list));
      } catch (_) {}

      callback(list);
    },
    (err) => {
      console.warn('[ProjetosPDCA] Erro no listener de medições:', err);
      if (onError) onError(err);
    }
  );

  return unsub;
}

// -------------------------------------------------------------
// MUTATIONS DE PROJETO (CRIAÇÃO, EDIÇÃO E EXCLUSÃO)
// -------------------------------------------------------------

export interface SalvarProjetoParams {
  projeto: Partial<ProjetoPdca>;
  currentUser: AppUser;
  isNew: boolean;
  primeiroIndicador?: {
    nome: string;
    unidade: string;
    sentido: IndicadorSentido;
    linhaDeBase: number;
    meta: number;
    frequencia: IndicadorFrequencia;
    orientacoes?: string;
  };
  projetoExistente?: ProjetoPdca;
}

export async function salvarProjetoPdca(params: SalvarProjetoParams): Promise<{ success: boolean; projetoId?: string; error?: string }> {
  const { projeto, currentUser, isNew, primeiroIndicador, projetoExistente } = params;
  const agora = new Date().toISOString();

  if (isNew) {
    if (!canCreateProject(currentUser)) {
      return { success: false, error: 'Usuário não autenticado ou sem permissão para criar projetos.' };
    }

    // Validação estrita do 1º indicador obrigatório
    if (!primeiroIndicador || !primeiroIndicador.nome.trim()) {
      return { success: false, error: 'Todo projeto real deve ter pelo menos um indicador com valor inicial e meta.' };
    }
    if (primeiroIndicador.meta === primeiroIndicador.linhaDeBase) {
      return { success: false, error: 'A meta do indicador não pode ser igual à linha de base (cálculo de progresso indefinido).' };
    }

    const novoCodigo = await getNextProjetoCodigo();
    const novoProjetoId = `prj_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    const projetoCompleto: ProjetoPdca = {
      id: novoProjetoId,
      codigo: novoCodigo,
      nome: projeto.nome?.trim() || `Projeto ${novoCodigo}`,
      descricaoProblema: projeto.descricaoProblema?.trim() || '',
      objetivo: projeto.objetivo?.trim() || '',
      area: projeto.area?.trim() || 'Qualidade',
      prioridade: (projeto.prioridade || 'Média') as ProjetoPrioridade,
      responsavelId: projeto.responsavelId || currentUser.id,
      responsavelNome: projeto.responsavelNome || currentUser.name,
      responsavelEmail: projeto.responsavelEmail || currentUser.email,
      criadorId: currentUser.id,
      criadorNome: currentUser.name,
      criadorEmail: currentUser.email,
      dataInicio: projeto.dataInicio || getBusinessDateStr(),
      prazoFinal: projeto.prazoFinal || getBusinessDateStr(),
      participantesAdicionais: projeto.participantesAdicionais || [],
      anexos: projeto.anexos || [],
      comentarios: projeto.comentarios || [],
      status: 'Não iniciado',
      isDemonstrativo: false,
      historico: [
        {
          id: `h_${Date.now()}`,
          dataHora: agora,
          usuarioId: currentUser.id,
          usuarioNome: currentUser.name,
          acao: `Projeto ${novoCodigo} criado com sucesso por ${currentUser.name}.`
        }
      ],
      criadoEm: agora,
      atualizadoEm: agora
    };

    // Indicador inicial atômico
    const novoIndicadorId = `ind_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const indicadorCompleto: IndicadorPdca = {
      id: novoIndicadorId,
      projetoId: novoProjetoId,
      projetoCodigo: novoCodigo,
      nome: primeiroIndicador.nome.trim(),
      unidade: primeiroIndicador.unidade.trim(),
      sentido: primeiroIndicador.sentido,
      linhaDeBase: Number(primeiroIndicador.linhaDeBase),
      meta: Number(primeiroIndicador.meta),
      frequencia: primeiroIndicador.frequencia,
      responsavelId: projetoCompleto.responsavelId,
      responsavelNome: projetoCompleto.responsavelNome,
      responsavelEmail: projetoCompleto.responsavelEmail,
      dataInicioAcompanhamento: projetoCompleto.dataInicio,
      orientacoes: primeiroIndicador.orientacoes?.trim() || '',
      isDemonstrativo: false,
      criadoEm: agora,
      atualizadoEm: agora
    };

    const batch = db.batch();
    batch.set(db.collection('projetos_pdca').doc(novoProjetoId), projetoCompleto);
    batch.set(db.collection('projetos_pdca_indicadores').doc(novoIndicadorId), indicadorCompleto);
    await batch.commit();

    // Notificação de atribuição caso o responsável não seja o próprio criador
    if (projetoCompleto.responsavelId !== currentUser.id) {
      try {
        await notificationEngine.emitEvent({
          deduplicationKey: `prj:atrib:projeto:${novoProjetoId}:${projetoCompleto.responsavelId}`,
          tipo: 'INFO',
          prioridade: 'INFO',
          titulo: `Atribuição de Projeto: ${novoCodigo}`,
          mensagem: `Você foi designado por ${currentUser.name} como responsável principal pelo projeto "${projetoCompleto.nome}".`,
          entityType: 'projetos',
          entityId: novoProjetoId,
          destinatarios: [projetoCompleto.responsavelEmail || projetoCompleto.responsavelId],
          targetView: 'projects'
        });
      } catch (_) {}
    }

    return { success: true, projetoId: novoProjetoId };
  } else {
    // EDIÇÃO DE PROJETO EXISTENTE
    if (!projetoExistente) {
      return { success: false, error: 'Registro do projeto anterior não localizado para validação de permissões.' };
    }

    // 1. Verificação se tentou alterar responsável
    const mudouResponsavel = projeto.responsavelId && projeto.responsavelId !== projetoExistente.responsavelId;
    if (mudouResponsavel && !canChangeResponsibles(currentUser, projetoExistente)) {
      return {
        success: false,
        error: 'Apenas o criador do projeto possui autorização para alterar o responsável principal. (Regra Seção 3)'
      };
    }

    if (!canEditProjectDetails(currentUser, projetoExistente)) {
      return { success: false, error: 'Você não possui permissão para editar os dados deste projeto.' };
    }

    const updates: Partial<ProjetoPdca> = {
      ...projeto,
      atualizadoEm: agora
    };

    // Histórico de alteração
    const historicoAtualizado = [
      ...(projetoExistente.historico || []),
      {
        id: `h_${Date.now()}`,
        dataHora: agora,
        usuarioId: currentUser.id,
        usuarioNome: currentUser.name,
        acao: `Projeto atualizado por ${currentUser.name}.`
      }
    ];
    updates.historico = historicoAtualizado;

    await db.collection('projetos_pdca').doc(projetoExistente.id).update(updates);

    if (mudouResponsavel && projeto.responsavelId && projeto.responsavelId !== currentUser.id) {
      try {
        await notificationEngine.emitEvent({
          deduplicationKey: `prj:atrib:projeto:${projetoExistente.id}:${projeto.responsavelId}:${Date.now()}`,
          tipo: 'INFO',
          prioridade: 'INFO',
          titulo: `Nova Atribuição de Responsabilidade: ${projetoExistente.codigo}`,
          mensagem: `Você foi designado como novo responsável principal pelo projeto "${projetoExistente.nome}".`,
          entityType: 'projetos',
          entityId: projetoExistente.id,
          destinatarios: [projeto.responsavelEmail || projeto.responsavelId],
          targetView: 'projects'
        });
      } catch (_) {}
    }

    return { success: true, projetoId: projetoExistente.id };
  }
}

/**
 * Exclusão de projeto com dupla confirmação e remoção de registros dependentes.
 */
export async function excluirProjetoPdca(
  projeto: ProjetoPdca,
  currentUser: AppUser,
  palavraConfirmacao: string
): Promise<{ success: boolean; error?: string }> {
  if (palavraConfirmacao.trim().toUpperCase() !== 'EXCLUIR') {
    return { success: false, error: 'A palavra EXCLUIR digitada não confere.' };
  }

  if (!canDeleteProject(currentUser, projeto)) {
    return { success: false, error: 'Apenas o criador do projeto ou um administrador pode excluí-lo.' };
  }

  try {
    const batch = db.batch();

    // 1. Remove atividades
    const ativsSnap = await db.collection('projetos_pdca_atividades').where('projetoId', '==', projeto.id).get();
    ativsSnap.docs.forEach(d => batch.delete(d.ref));

    // 2. Remove indicadores
    const indSnap = await db.collection('projetos_pdca_indicadores').where('projetoId', '==', projeto.id).get();
    indSnap.docs.forEach(d => batch.delete(d.ref));

    // 3. Remove medições
    const medSnap = await db.collection('projetos_pdca_medicoes').where('projetoId', '==', projeto.id).get();
    medSnap.docs.forEach(d => batch.delete(d.ref));

    // 4. Remove documento do projeto
    batch.delete(db.collection('projetos_pdca').doc(projeto.id));

    // 5. Registra log
    const logRef = db.collection('projetos_pdca_logs').doc();
    batch.set(logRef, {
      id: logRef.id,
      tipo: 'EXCLUSAO_PROJETO',
      projetoId: projeto.id,
      projetoCodigo: projeto.codigo,
      projetoNome: projeto.nome,
      usuarioId: currentUser.id,
      usuarioNome: currentUser.name,
      dataHora: new Date().toISOString()
    });

    await batch.commit();
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Falha ao excluir projeto.' };
  }
}

// -------------------------------------------------------------
// MUTATIONS DE ATIVIDADE PDCA (INCLUINDO TRANSIÇÃO AUTOMÁTICA)
// -------------------------------------------------------------

export interface SalvarAtividadeParams {
  atividade: Partial<AtividadePdca>;
  projeto: ProjetoPdca;
  todasAtividadesDoProjeto: AtividadePdca[];
  currentUser: AppUser;
  isNew: boolean;
  atividadeExistente?: AtividadePdca;
}

export async function salvarAtividadePdca(params: SalvarAtividadeParams): Promise<{ success: boolean; error?: string }> {
  const { atividade, projeto, todasAtividadesDoProjeto, currentUser, isNew, atividadeExistente } = params;
  const agora = new Date().toISOString();
  const hojeStr = getBusinessDateStr();

  if (isNew) {
    if (!canEditProjectDetails(currentUser, projeto)) {
      return { success: false, error: 'Você não possui permissão para adicionar atividades a este projeto.' };
    }

    const novaAtivId = `ativ_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const novaAtividade: AtividadePdca = {
      id: novaAtivId,
      projetoId: projeto.id,
      projetoCodigo: projeto.codigo,
      fase: (atividade.fase || 'P') as PdcaFase,
      descricao: atividade.descricao?.trim() || '',
      responsavelId: atividade.responsavelId || currentUser.id,
      responsavelNome: atividade.responsavelNome || currentUser.name,
      responsavelEmail: atividade.responsavelEmail || currentUser.email,
      prioridade: (atividade.prioridade || 'Média') as ProjetoPrioridade,
      dataInicio: atividade.dataInicio || hojeStr,
      prazo: atividade.prazo || hojeStr,
      status: (atividade.status || 'Não iniciada'),
      dataConclusao: atividade.status === 'Concluída' ? hojeStr : undefined,
      comoExecutar: atividade.comoExecutar?.trim() || '',
      comentarios: [],
      anexos: atividade.anexos || [],
      isDemonstrativo: Boolean(projeto.isDemonstrativo),
      historico: [
        {
          id: `h_${Date.now()}`,
          dataHora: agora,
          usuarioId: currentUser.id,
          usuarioNome: currentUser.name,
          acao: `Atividade criada na fase ${atividade.fase || 'P'} por ${currentUser.name}.`
        }
      ],
      criadoEm: agora,
      atualizadoEm: agora
    };

    const batch = db.batch();
    batch.set(db.collection('projetos_pdca_atividades').doc(novaAtivId), novaAtividade);

    // Se o projeto estava "Concluído" e adicionou uma atividade pendente, reabre para "Em andamento"
    if (projeto.status === 'Concluído' && novaAtividade.status !== 'Concluída' && novaAtividade.status !== 'Cancelada') {
      batch.update(db.collection('projetos_pdca').doc(projeto.id), {
        status: 'Em andamento',
        dataConclusao: null,
        concluidoPor: null,
        atualizadoEm: agora,
        historico: [
          ...(projeto.historico || []),
          {
            id: `h_${Date.now()}`,
            dataHora: agora,
            usuarioId: currentUser.id,
            usuarioNome: currentUser.name,
            acao: 'Projeto retornado para Em andamento devido à inclusão de nova atividade pendente.'
          }
        ]
      });
    }

    await batch.commit();

    // Notificação se responsável for outro
    if (novaAtividade.responsavelId !== currentUser.id && !projeto.isDemonstrativo) {
      try {
        await notificationEngine.emitEvent({
          deduplicationKey: `prj:atrib:ativ:${novaAtivId}:${novaAtividade.responsavelId}`,
          tipo: 'INFO',
          prioridade: 'INFO',
          titulo: `Nova Atividade Atribuída: ${projeto.codigo}`,
          mensagem: `Você foi designado por ${currentUser.name} para a atividade "${novaAtividade.descricao}" na fase ${novaAtividade.fase}.`,
          entityType: 'projetos',
          entityId: projeto.id,
          destinatarios: [novaAtividade.responsavelEmail || novaAtividade.responsavelId],
          targetView: 'projects'
        });
      } catch (_) {}
    }

    return { success: true };
  } else {
    // EDIÇÃO DE ATIVIDADE
    if (!atividadeExistente) {
      return { success: false, error: 'Atividade existente não informada.' };
    }

    // Regra da troca de responsável: somente criador do projeto!
    const mudouResp = atividade.responsavelId && atividade.responsavelId !== atividadeExistente.responsavelId;
    if (mudouResp && !canChangeResponsibles(currentUser, projeto)) {
      return { success: false, error: 'Apenas o criador do projeto pode atribuir ou trocar responsáveis de atividades.' };
    }

    if (!canEditAtividade(currentUser, projeto, atividadeExistente)) {
      return { success: false, error: 'Você não possui permissão para editar esta atividade.' };
    }

    const updates: Partial<AtividadePdca> = {
      ...atividade,
      atualizadoEm: agora
    };

    // Histórico e transição de conclusão/reabertura
    const hist = [...(atividadeExistente.historico || [])];

    if (atividade.status === 'Concluída' && atividadeExistente.status !== 'Concluída') {
      updates.dataConclusao = hojeStr;
      hist.push({
        id: `h_${Date.now()}`,
        dataHora: agora,
        usuarioId: currentUser.id,
        usuarioNome: currentUser.name,
        acao: `Atividade concluída por ${currentUser.name} em ${hojeStr}.`
      });
    } else if (atividadeExistente.status === 'Concluída' && atividade.status && atividade.status !== 'Concluída') {
      const dataAnterior = atividadeExistente.dataConclusao || 'data não informada';
      updates.dataConclusao = undefined;
      hist.push({
        id: `h_${Date.now()}`,
        dataHora: agora,
        usuarioId: currentUser.id,
        usuarioNome: currentUser.name,
        acao: `Atividade reaberta por ${currentUser.name}. Conclusão anterior em ${dataAnterior} preservada no histórico.`
      });
    } else {
      hist.push({
        id: `h_${Date.now()}`,
        dataHora: agora,
        usuarioId: currentUser.id,
        usuarioNome: currentUser.name,
        acao: `Atividade editada por ${currentUser.name}.`
      });
    }

    updates.historico = hist;

    const batch = db.batch();
    batch.update(db.collection('projetos_pdca_atividades').doc(atividadeExistente.id), updates);

    // Avaliação de conclusão automática do projeto
    const ativsAtualizadas = todasAtividadesDoProjeto.map(a => a.id === atividadeExistente.id ? { ...a, ...updates } : a);
    const validas = ativsAtualizadas.filter(isAtividadeValida);
    const concluidas = validas.filter(isAtividadeConcluida);

    if (validas.length > 0 && concluidas.length === validas.length && projeto.status !== 'Concluído') {
      // Conclui projeto automaticamente
      batch.update(db.collection('projetos_pdca').doc(projeto.id), {
        status: 'Concluído',
        dataConclusao: hojeStr,
        concluidoPor: currentUser.name,
        atualizadoEm: agora,
        historico: [
          ...(projeto.historico || []),
          {
            id: `h_${Date.now()}`,
            dataHora: agora,
            usuarioId: currentUser.id,
            usuarioNome: currentUser.name,
            acao: 'Projeto concluído automaticamente pelo término de todas as atividades válidas.'
          }
        ]
      });
    } else if (projeto.status === 'Concluído' && concluidas.length < validas.length) {
      // Reabre projeto automaticamente
      batch.update(db.collection('projetos_pdca').doc(projeto.id), {
        status: 'Em andamento',
        dataConclusao: null,
        concluidoPor: null,
        atualizadoEm: agora,
        historico: [
          ...(projeto.historico || []),
          {
            id: `h_${Date.now()}`,
            dataHora: agora,
            usuarioId: currentUser.id,
            usuarioNome: currentUser.name,
            acao: 'Projeto retornado para Em andamento devido à reabertura ou inclusão de atividade pendente.'
          }
        ]
      });
    }

    await batch.commit();

    return { success: true };
  }
}

export async function excluirAtividadePdca(
  atividade: AtividadePdca,
  projeto: ProjetoPdca,
  currentUser: AppUser
): Promise<{ success: boolean; error?: string }> {
  if (!canEditAtividade(currentUser, projeto, atividade)) {
    return { success: false, error: 'Você não possui permissão para excluir esta atividade.' };
  }

  await db.collection('projetos_pdca_atividades').doc(atividade.id).delete();
  return { success: true };
}

// -------------------------------------------------------------
// MUTATIONS DE INDICADOR PDCA
// -------------------------------------------------------------

export interface SalvarIndicadorParams {
  indicador: Partial<IndicadorPdca>;
  projeto: ProjetoPdca;
  currentUser: AppUser;
  isNew: boolean;
  indicadorExistente?: IndicadorPdca;
}

export async function salvarIndicadorPdca(params: SalvarIndicadorParams): Promise<{ success: boolean; error?: string }> {
  const { indicador, projeto, currentUser, isNew, indicadorExistente } = params;
  const agora = new Date().toISOString();

  if (!indicador.nome?.trim()) {
    return { success: false, error: 'Nome do indicador é obrigatório.' };
  }

  const base = Number(indicador.linhaDeBase);
  const meta = Number(indicador.meta);

  if (isNaN(base) || isNaN(meta)) {
    return { success: false, error: 'Linha de base e meta devem ser valores numéricos válidos.' };
  }

  if (base === meta) {
    return { success: false, error: 'A meta não pode ser idêntica à linha de base.' };
  }

  if (isNew) {
    if (!canEditProjectDetails(currentUser, projeto)) {
      return { success: false, error: 'Você não possui permissão para adicionar indicadores neste projeto.' };
    }

    const novoIndId = `ind_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const novoIndicador: IndicadorPdca = {
      id: novoIndId,
      projetoId: projeto.id,
      projetoCodigo: projeto.codigo,
      nome: indicador.nome.trim(),
      unidade: indicador.unidade?.trim() || '%',
      sentido: (indicador.sentido || 'Maior é melhor') as IndicadorSentido,
      linhaDeBase: base,
      meta: meta,
      frequencia: (indicador.frequencia || 'Semanal') as IndicadorFrequencia,
      responsavelId: indicador.responsavelId || currentUser.id,
      responsavelNome: indicador.responsavelNome || currentUser.name,
      responsavelEmail: indicador.responsavelEmail || currentUser.email,
      dataInicioAcompanhamento: indicador.dataInicioAcompanhamento || getBusinessDateStr(),
      orientacoes: indicador.orientacoes?.trim() || '',
      isDemonstrativo: Boolean(projeto.isDemonstrativo),
      criadoEm: agora,
      atualizadoEm: agora
    };

    await db.collection('projetos_pdca_indicadores').doc(novoIndId).set(novoIndicador);
    return { success: true };
  } else {
    if (!indicadorExistente) return { success: false, error: 'Indicador anterior não localizado.' };

    const mudouResp = indicador.responsavelId && indicador.responsavelId !== indicadorExistente.responsavelId;
    if (mudouResp && !canChangeResponsibles(currentUser, projeto)) {
      return { success: false, error: 'Apenas o criador do projeto pode alterar responsáveis de indicadores.' };
    }

    if (!canEditIndicador(currentUser, projeto, indicadorExistente)) {
      return { success: false, error: 'Você não possui permissão para editar este indicador.' };
    }

    const updates: Partial<IndicadorPdca> = {
      ...indicador,
      linhaDeBase: base,
      meta: meta,
      atualizadoEm: agora
    };

    await db.collection('projetos_pdca_indicadores').doc(indicadorExistente.id).update(updates);
    return { success: true };
  }
}

export async function excluirIndicadorPdca(
  indicador: IndicadorPdca,
  projeto: ProjetoPdca,
  todosIndicadoresDoProjeto: IndicadorPdca[],
  currentUser: AppUser
): Promise<{ success: boolean; error?: string }> {
  // Regra crítica: Não permitir remover o último indicador de um projeto real
  if (!projeto.isDemonstrativo && todosIndicadoresDoProjeto.length <= 1) {
    return {
      success: false,
      error: 'Todo projeto real deve possuir pelo menos um indicador de resultado. Cadastre outro indicador antes de remover este.'
    };
  }

  if (!canEditIndicador(currentUser, projeto, indicador)) {
    return { success: false, error: 'Você não possui permissão para remover este indicador.' };
  }

  // Remove também medições vinculadas
  const batch = db.batch();
  batch.delete(db.collection('projetos_pdca_indicadores').doc(indicador.id));

  const medSnap = await db.collection('projetos_pdca_medicoes').where('indicadorId', '==', indicador.id).get();
  medSnap.docs.forEach(d => batch.delete(d.ref));

  await batch.commit();
  return { success: true };
}

// -------------------------------------------------------------
// MUTATIONS DE MEDIÇÕES MANUAIS
// -------------------------------------------------------------

export async function salvarMedicaoPdca(
  medicao: Partial<MedicaoPdca>,
  indicador: IndicadorPdca,
  projeto: ProjetoPdca,
  currentUser: AppUser
): Promise<{ success: boolean; error?: string }> {
  if (!canEditIndicador(currentUser, projeto, indicador)) {
    return { success: false, error: 'Você não possui permissão para registrar medições neste indicador.' };
  }

  const valor = Number(medicao.valor);
  if (isNaN(valor)) {
    return { success: false, error: 'O valor da medição deve ser um número válido.' };
  }

  const agora = new Date().toISOString();
  const novaMedId = `med_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

  const novaMedicao: MedicaoPdca = {
    id: novaMedId,
    indicadorId: indicador.id,
    projetoId: projeto.id,
    projetoCodigo: projeto.codigo,
    dataMedicao: medicao.dataMedicao || getBusinessDateStr(),
    valor: valor,
    atividadeRelacionadaId: medicao.atividadeRelacionadaId || undefined,
    faseRelacionada: medicao.faseRelacionada || undefined,
    observacoes: medicao.observacoes?.trim() || '',
    evidencias: medicao.evidencias || [],
    autorId: currentUser.id,
    autorNome: currentUser.name,
    criadoEm: agora,
    isDemonstrativo: Boolean(projeto.isDemonstrativo)
  };

  await db.collection('projetos_pdca_medicoes').doc(novaMedId).set(novaMedicao);
  return { success: true };
}

export async function excluirMedicaoPdca(
  medicaoId: string,
  indicador: IndicadorPdca,
  projeto: ProjetoPdca,
  currentUser: AppUser
): Promise<{ success: boolean; error?: string }> {
  if (!canEditIndicador(currentUser, projeto, indicador)) {
    return { success: false, error: 'Você não possui permissão para excluir esta medição.' };
  }

  await db.collection('projetos_pdca_medicoes').doc(medicaoId).delete();
  return { success: true };
}

// -------------------------------------------------------------
// MOTOR DE ALERTA E NOTIFICAÇÕES IDEMPOTENTES (SEÇÃO 11)
// -------------------------------------------------------------
export async function verificarAlertasProjetosPdca(
  projetos: ProjetoPdca[],
  atividades: AtividadePdca[],
  indicadores: IndicadorPdca[],
  medicoes: MedicaoPdca[]
): Promise<void> {
  const hojeStr = getBusinessDateStr();
  const d2 = new Date();
  d2.setDate(d2.getDate() + 2);
  const daqui2DiasStr = getBusinessDateStr(d2);

  // Filtra projetos reais (PRJ-000 é estritamente ignorado nas notificações)
  const projetosReais = projetos.filter(p => !p.isDemonstrativo && p.status !== 'Cancelado');

  for (const proj of projetosReais) {
    const ativsDoProjeto = atividades.filter(a => a.projetoId === proj.id && isAtividadeValida(a) && !isAtividadeConcluida(a));

    for (const ativ of ativsDoProjeto) {
      // 1. Atividade com vencimento em 2 dias
      if (ativ.prazo === daqui2DiasStr) {
        try {
          await notificationEngine.emitEvent({
            deduplicationKey: `prj:venc2d:${ativ.id}:${hojeStr}`,
            tipo: 'ATENÇÃO',
            prioridade: 'ATENÇÃO',
            titulo: `Prazo Próximo (2 dias): ${proj.codigo}`,
            mensagem: `A atividade "${ativ.descricao}" vence em 2 dias (${ativ.prazo}).`,
            entityType: 'projetos',
            entityId: proj.id,
            destinatarios: [ativ.responsavelEmail || ativ.responsavelId],
            targetView: 'projects',
            prazo: ativ.prazo,
            diasRestantes: 2
          });
        } catch (_) {}
      }

      // 2. Atividade atrasada
      if (ativ.prazo && ativ.prazo < hojeStr) {
        const dests = Array.from(new Set([
          ativ.responsavelEmail || ativ.responsavelId,
          proj.criadorEmail || proj.criadorId,
          proj.responsavelEmail || proj.responsavelId
        ])).filter(Boolean);

        try {
          await notificationEngine.emitEvent({
            deduplicationKey: `prj:atrasada:${ativ.id}:${hojeStr}`,
            tipo: 'CRÍTICA',
            prioridade: 'CRÍTICA',
            titulo: `Atividade Atrasada: ${proj.codigo}`,
            mensagem: `A atividade "${ativ.descricao}" na fase ${ativ.fase} está atrasada desde ${ativ.prazo}.`,
            entityType: 'projetos',
            entityId: proj.id,
            destinatarios: dests,
            targetView: 'projects',
            prazo: ativ.prazo
          });
        } catch (_) {}
      }
    }

    // 3. Medições pendentes conforme frequência do indicador
    const indicsDoProjeto = indicadores.filter(i => i.projetoId === proj.id && !i.isDemonstrativo);
    for (const ind of indicsDoProjeto) {
      const meds = medicoes.filter(m => m.indicadorId === ind.id);
      const ultMed = meds.sort((a, b) => (b.dataMedicao || '').localeCompare(a.dataMedicao || ''))[0];
      const dataRef = ultMed ? ultMed.dataMedicao : ind.dataInicioAcompanhamento;
      const proxMed = calcularProximaMedicao(dataRef, ind.frequencia);

      if (proxMed && proxMed <= hojeStr) {
        const dests = Array.from(new Set([
          ind.responsavelEmail || ind.responsavelId,
          proj.criadorEmail || proj.criadorId,
          proj.responsavelEmail || proj.responsavelId
        ])).filter(Boolean);

        try {
          await notificationEngine.emitEvent({
            deduplicationKey: `prj:med_pend:${ind.id}:${proxMed}`,
            tipo: 'ATENÇÃO',
            prioridade: 'ATENÇÃO',
            titulo: `Medição Pendente: ${ind.nome}`,
            mensagem: `A medição periódica (${ind.frequencia}) do indicador "${ind.nome}" está prevista para ${proxMed}.`,
            entityType: 'projetos',
            entityId: proj.id,
            destinatarios: dests,
            targetView: 'projects'
          });
        } catch (_) {}
      }
    }
  }
}

