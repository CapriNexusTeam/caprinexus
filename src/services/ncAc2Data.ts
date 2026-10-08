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
// CADASTRO DE SETORES / DEPARTAMENTOS DA EMPRESA COM LOCAIS ASSOCIADOS
// ---------------------------------------------------------------------------
export const STORAGE_KEY_NCAC2_SETORES = 'talos_ncac2_setores_v1';

export const INITIAL_NCAC2_SETORES: NcAc2Setor[] = [
  { 
    id: 'setor-producao', 
    nome: 'Produção', 
    ativo: true, 
    descricao: 'Benefício, Torra e Processamento Industrial de Café',
    locais: ['Chão de Fábrica Geral', 'Moega de Recepção', 'Linha de Limpeza', 'Selecionadora Óptica', 'Torrefação', 'Silos de Descanso', 'Empacotamento'],
    localPadrao: 'Chão de Fábrica Geral',
    criadoEm: '2026-01-01' 
  },
  { 
    id: 'setor-qualidade', 
    nome: 'Qualidade', 
    ativo: true, 
    descricao: 'Gestão da Qualidade, Laboratório e Análise Sensorial',
    locais: ['Laboratório Físico', 'Sala de Cup Test (Prova de Xícara)', 'Mesa de Classificação', 'Arquivo de Amostras'],
    localPadrao: 'Laboratório Físico',
    criadoEm: '2026-01-01' 
  },
  { 
    id: 'setor-manutencao', 
    nome: 'Manutenção', 
    ativo: true, 
    descricao: 'Manutenção Mecânica, Elétrica e Predial',
    locais: ['Oficina Mecânica', 'Oficina Elétrica', 'Almoxarifado Técnico', 'Sala de Compressores'],
    localPadrao: 'Oficina Mecânica',
    criadoEm: '2026-01-01' 
  },
  { 
    id: 'setor-logistica', 
    nome: 'Logística', 
    ativo: true, 
    descricao: 'Recebimento, Expedição e Armazenagem',
    locais: ['Doca 01', 'Doca 02', 'Pátio de Carregamento', 'Balança Rodoviária'],
    localPadrao: 'Doca 01',
    criadoEm: '2026-01-01' 
  },
  { 
    id: 'setor-armazem', 
    nome: 'Operações / Armazém', 
    ativo: true, 
    descricao: 'Movimentação e Empilhamento de Sacaria',
    locais: ['Armazém A (Sacaria)', 'Armazém B (Big Bags)', 'Tulhas de Armazenamento', 'Pátio de Estocagem'],
    localPadrao: 'Armazém A (Sacaria)',
    criadoEm: '2026-01-01' 
  },
  { 
    id: 'setor-compras', 
    nome: 'Compras', 
    ativo: true, 
    descricao: 'Aquisições e Suprimentos Industriais',
    locais: ['Escritório de Compras', 'Recepção de Mercadorias'],
    localPadrao: 'Escritório de Compras',
    criadoEm: '2026-01-01' 
  },
  { 
    id: 'setor-comercial', 
    nome: 'Comercial / Vendas', 
    ativo: true, 
    descricao: 'Atendimento a Clientes e Exportação',
    locais: ['Sala Comercial', 'Sala de Reuniões'],
    localPadrao: 'Sala Comercial',
    criadoEm: '2026-01-01' 
  },
  { 
    id: 'setor-engenharia', 
    nome: 'Engenharia', 
    ativo: true, 
    descricao: 'Projetos, Melhorias e Instalações Industriais',
    locais: ['Sala de Projetos', 'Área Fabril'],
    localPadrao: 'Sala de Projetos',
    criadoEm: '2026-01-01' 
  },
  { 
    id: 'setor-rh', 
    nome: 'RH', 
    ativo: true, 
    descricao: 'Recursos Humanos e Treinamentos',
    locais: ['Sala de Treinamento', 'Administração'],
    localPadrao: 'Administração',
    criadoEm: '2026-01-01' 
  },
  { 
    id: 'setor-ti', 
    nome: 'TI', 
    ativo: true, 
    descricao: 'Tecnologia da Informação e Sistemas',
    locais: ['CPD / Sala de Servidores', 'Suporte Técnico'],
    localPadrao: 'Suporte Técnico',
    criadoEm: '2026-01-01' 
  },
  { 
    id: 'setor-financeiro', 
    nome: 'Financeiro', 
    ativo: true, 
    descricao: 'Controladoria e Finanças',
    locais: ['Controladoria', 'Contabilidade'],
    localPadrao: 'Controladoria',
    criadoEm: '2026-01-01' 
  }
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
// VALIDAÇÃO E FORMATAÇÃO DE EVIDÊNCIAS
// ---------------------------------------------------------------------------
export function isValidEvidenceUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return /^https?:\/\//i.test(trimmed) || /^www\./i.test(trimmed);
}

export function formatEvidenceUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (/^www\./i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

// ---------------------------------------------------------------------------
// CONSULTA DE EQUIPAMENTOS DO REGISTRO PATRIMONIAL (SEM DUPLICAÇÃO DE BASE)
// ---------------------------------------------------------------------------
import { DEFAULT_ASSET_RECORDS } from '../components/inventarioPatrimonial/mockData';
import { AssetRecord } from '../components/inventarioPatrimonial/types';

export function loadPatrimonioEquipamentos(): Array<{
  id: string;
  tag: string;
  description: string;
  room?: string;
  macroArea?: string;
  status: string;
}> {
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem('capricornio_inventario_patrimonial_assets_v2') : null;
    let list: AssetRecord[] = [];
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        list = parsed;
      }
    }
    if (list.length === 0) {
      list = DEFAULT_ASSET_RECORDS;
    }

    return list.map(a => ({
      id: a.id,
      tag: a.tag || a.id,
      description: a.description || 'Equipamento',
      room: a.room,
      macroArea: a.macroArea,
      status: a.status
    }));
  } catch {
    return DEFAULT_ASSET_RECORDS.map(a => ({
      id: a.id,
      tag: a.tag || a.id,
      description: a.description || 'Equipamento',
      room: a.room,
      macroArea: a.macroArea,
      status: a.status
    }));
  }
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
  equipamentoOuMotivo?: string,
  dadosEquipamento?: {
    equipamentoId?: string;
    equipamentoTag?: string;
    equipamentoNome?: string;
    tipoFalha?: 'Mecânica' | 'Elétrica' | 'Operacional' | 'Outra';
  }
): Promise<{ id: string; numeroOSFormatado: string }> {
  try {
    // 1. Prevenção de duplicidade: se já existe O.S. vinculada à mesma NC, retorna a existente
    if (nc.osVinculadaId && nc.osVinculadaNumero) {
      return {
        id: nc.osVinculadaId,
        numeroOSFormatado: nc.osVinculadaNumero
      };
    }

    const prioridade: OsPriority = 
      nc.gravidade === 'Crítica' ? 'Urgente' :
      nc.gravidade === 'Alta' ? 'Alta' :
      nc.gravidade === 'Média' ? 'Média' : 'Baixa';

    const tagEquipamento = dadosEquipamento?.equipamentoTag || nc.equipamentoTag;
    const nomeEquipamento = dadosEquipamento?.equipamentoNome || nc.equipamentoNome;
    const identificacaoEquipamento = tagEquipamento 
      ? `${tagEquipamento}${nomeEquipamento ? ` - ${nomeEquipamento}` : ''}`
      : (equipamentoOuMotivo || nc.onde || 'Equipamento Geral / Linha Operacional');

    const tipoFalhaDesc = dadosEquipamento?.tipoFalha || nc.tipoFalhaMaquina || '';
    const falhaInfo = tipoFalhaDesc ? ` [Falha ${tipoFalhaDesc}]` : '';

    const descricaoOcorrencia = `[Origem NC: ${nc.numRegistro}]${falhaInfo} ${nc.titulo ? `${nc.titulo}: ` : ''}${nc.descricaoDesvio}${equipamentoOuMotivo && equipamentoOuMotivo !== identificacaoEquipamento ? ` (Obs: ${equipamentoOuMotivo})` : ''}`;

    const novaOs = await manutencaoService.criarOrdem({
      dataAbertura: new Date().toISOString().split('T')[0],
      solicitante: solicitante || nc.emitente || 'Gestor da Qualidade',
      departamento: nc.departamento || 'Produção',
      setor: nc.departamento || 'Produção',
      equipamento: identificacaoEquipamento,
      ativoId: dadosEquipamento?.equipamentoId || nc.equipamentoId || tagEquipamento,
      ativoTag: tagEquipamento,
      equipamentoTag: tagEquipamento,
      tipoManutencao: 'Corretiva',
      prioridade,
      descricaoOcorrencia,
      descricao: descricaoOcorrencia,
      status: 'ABERTA',
      custo: 0,
      maquinaParada: nc.gravidade === 'Crítica' || nc.gravidade === 'Alta',
      observacoes: `Vinculada à Não Conformidade ${nc.numRegistro} (SGQ NCAC 2)`
    } as any);

    const numFormatado = novaOs.numeroOSFormatado || novaOs.id;

    addNcAc2Log(
      'Integração O.S.',
      `Ordem de Serviço ${numFormatado} gerada no módulo de Manutenção para a ${nc.numRegistro}`,
      `Equipamento: ${identificacaoEquipamento}. Solicitante: ${solicitante}. Prioridade: ${prioridade}.${tipoFalhaDesc ? ` Falha: ${tipoFalhaDesc}.` : ''}`,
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

