// src/services/ncAc2Data.ts
// Camada de Dados, Persistência Local (LocalStorage v2) e Sincronização da NCAC 2 Integrada

import { 
  NcAc2Record, 
  NcAc2Setor, 
  NcAc2Sugestao, 
  NcAc2Log, 
  NcAc2NotificacaoItem 
} from '../types/ncAc2Types';
import { db } from './firebaseConfig';
import { 
  collection, 
  doc, 
  getDocs, 
  setDoc, 
  deleteDoc 
} from 'firebase/firestore';

export const STORAGE_KEY_NCAC2 = 'talos_ncac2_records_v2';
const FIRESTORE_COLLECTION = 'nc_ac2_records';

// Base oficial inicia 100% limpa, sem registros simulados ou mock
export const INITIAL_MOCK_NCAC2: NcAc2Record[] = [];

export function loadStoredNcAc2Records(): NcAc2Record[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (_) {}
  return [];
}

export function saveStoredNcAc2Records(records: NcAc2Record[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2, JSON.stringify(records));
  } catch (_) {}
}

export async function fetchNcAc2FromFirestore(): Promise<NcAc2Record[]> {
  try {
    const colRef = collection(db, FIRESTORE_COLLECTION);
    const snap = await getDocs(colRef);
    if (!snap.empty) {
      const docs: NcAc2Record[] = [];
      snap.forEach(docSnap => {
        docs.push({ id: docSnap.id, ...docSnap.data() } as NcAc2Record);
      });
      return docs;
    }
  } catch (err) {
    console.warn('Erro ao buscar registros da NCAC 2 no Firestore:', err);
  }
  return [];
}

export async function syncNcAc2ToFirestore(record: NcAc2Record): Promise<void> {
  try {
    const docRef = doc(db, FIRESTORE_COLLECTION, record.id);
    await setDoc(docRef, record, { merge: true });
  } catch (err) {
    console.warn('Erro ao sincronizar registro com Firestore:', err);
  }
}

export async function deleteNcAc2FromFirestore(recordId: string): Promise<void> {
  try {
    const docRef = doc(db, FIRESTORE_COLLECTION, recordId);
    await deleteDoc(docRef);
  } catch (err) {
    console.warn('Erro ao excluir registro no Firestore:', err);
  }
}

// ---------------------------------------------------------------------------
// CADASTRO DE SETORES / DEPARTAMENTOS DA EMPRESA
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_SETORES = 'talos_ncac2_setores_v1';

export const INITIAL_NCAC2_SETORES: NcAc2Setor[] = [
  { id: 'setor-qualidade', nome: 'Qualidade', ativo: true, descricao: 'Gestão da Qualidade e Laboratório', criadoEm: '2026-01-01' },
  { id: 'setor-producao', nome: 'Produção', ativo: true, descricao: 'Benefício e Processamento de Café', criadoEm: '2026-01-01' },
  { id: 'setor-manutencao', nome: 'Manutenção', ativo: true, descricao: 'Manutenção Mecânica, Elétrica e Predial', criadoEm: '2026-01-01' },
  { id: 'setor-logistica', nome: 'Logística', ativo: true, descricao: 'Recebimento, Expedição e Armazenagem', criadoEm: '2026-01-01' },
  { id: 'setor-armazem', nome: 'Operações / Armazém', ativo: true, descricao: 'Movimentação e Empilhamento de Sacaria', criadoEm: '2026-01-01' },
  { id: 'setor-compras', nome: 'Compras', ativo: true, descricao: 'Aquisições e Suprimentos Industriais', criadoEm: '2026-01-01' },
  { id: 'setor-comercial', nome: 'Comercial / Vendas', ativo: true, descricao: 'Atendimento a Clientes e Exportação', criadoEm: '2026-01-01' },
  { id: 'setor-engenharia', nome: 'Engenharia', ativo: true, descricao: 'Projetos, Melhorias e Instalações', criadoEm: '2026-01-01' },
  { id: 'setor-rh', nome: 'RH', ativo: true, descricao: 'Recursos Humanos e Treinamentos', criadoEm: '2026-01-01' },
  { id: 'setor-ti', nome: 'TI', ativo: true, descricao: 'Tecnologia da Informação e Sistemas', criadoEm: '2026-01-01' },
  { id: 'setor-financeiro', nome: 'Financeiro', ativo: true, descricao: 'Controladoria e Finanças', criadoEm: '2026-01-01' }
];

export function loadStoredNcAc2Setores(): NcAc2Setor[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_SETORES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  return INITIAL_NCAC2_SETORES;
}

export function saveStoredNcAc2Setores(setores: NcAc2Setor[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_SETORES, JSON.stringify(setores));
  } catch (_) {}
}

// ---------------------------------------------------------------------------
// SUGESTÕES EXCLUSIVAS DA NCAC 2
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_SUGESTOES = 'talos_ncac2_sugestoes_v2';
export const INITIAL_NCAC2_SUGESTOES: NcAc2Sugestao[] = [];

export function loadStoredNcAc2Sugestoes(): NcAc2Sugestao[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_SUGESTOES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return [];
}

export function saveStoredNcAc2Sugestoes(sugestoes: NcAc2Sugestao[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_SUGESTOES, JSON.stringify(sugestoes));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('capri_nexus_notificacoes_updated'));
    }
  } catch (_) {}
}

// ---------------------------------------------------------------------------
// LOGS DE AUDITORIA DA NCAC 2
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_LOGS = 'talos_ncac2_logs_v2';
export const INITIAL_NCAC2_LOGS: NcAc2Log[] = [];

export function loadStoredNcAc2Logs(): NcAc2Log[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_LOGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return [];
}

export function saveStoredNcAc2Logs(logs: NcAc2Log[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_LOGS, JSON.stringify(logs));
  } catch (_) {}
}

export function clearStoredNcAc2Logs(): void {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_LOGS, JSON.stringify([]));
  } catch (_) {}
}

export function addNcAc2Log(acao: string, evento: string, detalhes: string, usuario: string, registroId?: string): void {
  try {
    const current = loadStoredNcAc2Logs();
    const now = new Date();
    const dataHora = `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
    const newEntry: NcAc2Log = {
      id: `log-nc2-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      dataHora,
      timestamp: now.getTime(),
      acao,
      evento,
      detalhes,
      usuario: usuario || 'Gestor da Qualidade',
      registroId
    };
    saveStoredNcAc2Logs([newEntry, ...current]);
  } catch (_) {}
}

// ---------------------------------------------------------------------------
// NOTIFICAÇÕES EXCLUSIVAS DA NCAC 2
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_NOTIFICACOES = 'talos_ncac2_notificacoes_v2';

export function loadStoredNcAc2Notificacoes(): NcAc2NotificacaoItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NCAC2_NOTIFICACOES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_) {}
  return [];
}

export function saveStoredNcAc2Notificacoes(notifs: NcAc2NotificacaoItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_NCAC2_NOTIFICACOES, JSON.stringify(notifs));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('capri_nexus_notificacoes_updated'));
    }
  } catch (_) {}
}

// ---------------------------------------------------------------------------
// INTEGRAÇÃO NCAC 2 ➔ ORDENS DE SERVIÇO (MANUTENÇÃO)
// ---------------------------------------------------------------------------
import { manutencaoService } from './manutencaoService';
import { OsPriority } from '../components/ordensServico/types';

export async function criarOsVinculadaNc(
  nc: NcAc2Record,
  solicitante: string,
  equipamentoOuMotivo?: string
): Promise<{ id: string; numeroOSFormatado: string }> {
  try {
    const prioridade: OsPriority = 
      nc.gravidade === 'Crítica' ? 'Urgente' :
      nc.gravidade === 'Alta' ? 'Alta' :
      nc.gravidade === 'Média' ? 'Média' : 'Baixa';

    const descricaoOcorrencia = `[Origem NC: ${nc.numRegistro}] ${nc.titulo ? `${nc.titulo}: ` : ''}${nc.descricaoDesvio}${equipamentoOuMotivo ? ` (Obs/Causa: ${equipamentoOuMotivo})` : ''}`;

    const novaOs = await manutencaoService.criarOrdem({
      dataAbertura: new Date().toISOString().split('T')[0],
      solicitante: solicitante || nc.emitente || 'Gestor da Qualidade',
      departamento: nc.departamento || 'Armazém',
      setor: nc.departamento || 'Armazém',
      equipamento: equipamentoOuMotivo || nc.onde || 'Equipamento Geral / Linha Operacional',
      tipoManutencao: 'Corretiva',
      prioridade,
      descricaoOcorrencia,
      descricao: descricaoOcorrencia,
      status: 'ABERTA',
      custo: 0,
      maquinaParada: nc.gravidade === 'Crítica' || nc.gravidade === 'Alta'
    });

    const numFormatado = novaOs.numeroOSFormatado || novaOs.id;

    addNcAc2Log(
      'Integração O.S.',
      `Ordem de Serviço ${numFormatado} aberta na Manutenção vinculada à ${nc.numRegistro}`,
      `Equipamento: ${equipamentoOuMotivo || nc.onde || 'Geral'}. Solicitante: ${solicitante}. Prioridade: ${prioridade}.`,
      solicitante,
      nc.id
    );

    return {
      id: novaOs.id,
      numeroOSFormatado: numFormatado
    };
  } catch (err: any) {
    console.error('Erro ao gerar Ordem de Serviço vinculada:', err);
    throw new Error(err?.message || 'Falha ao comunicar com o serviço de manutenção');
  }
}

