// src/components/produtividadeOperacional/services/registroOperacionalService.ts
// Persistência em Firestore e LocalStorage • Cálculos automáticos de Chão de Fábrica

import { db } from '../../../services/firebaseConfig';
import { systemSyncService } from '../../../services/systemSyncService';
import { GuiaRebeneficio } from '../../classificacao/types';
import { normalizarNomeCliente } from '../../classificacao/calculations';
import { 
  RegistroOperacionalGuia, 
  AberturaGuiaData, 
  BalancoMassaResultado,
  MesaEletronicaConfigItem
} from '../types';

export const REGISTRO_OPERACIONAL_STORAGE_KEY = 'talos_rebeneficio_registros_operacionais_v1';
export const REGISTRO_OPERACIONAL_OUTBOX_KEY = 'talos_rebeneficio_registros_operacionais_outbox_v1';
export const REGISTRO_OPERACIONAL_COLLECTION = 'rebeneficio_registros_operacionais';

const loadOutboxRegistros = (): Record<string, RegistroOperacionalGuia> => {
  try {
    const raw = localStorage.getItem(REGISTRO_OPERACIONAL_OUTBOX_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (_) {}
  return {};
};

const saveOutboxRegistros = (outbox: Record<string, RegistroOperacionalGuia>) => {
  try {
    localStorage.setItem(REGISTRO_OPERACIONAL_OUTBOX_KEY, JSON.stringify(outbox));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('talos_registro_operacional_sync_status', {
        detail: { pendingCount: Object.keys(outbox).length }
      }));
    }
  } catch (_) {}
};

export const flushPendingRegistrosOperacionais = async (): Promise<number> => {
  if (!db) return 0;
  const outbox = loadOutboxRegistros();
  const keys = Object.keys(outbox);
  if (keys.length === 0) return 0;

  let synced = 0;
  for (const docId of keys) {
    try {
      await db.collection(REGISTRO_OPERACIONAL_COLLECTION).doc(docId).set(outbox[docId], { merge: true });
      delete outbox[docId];
      synced++;
    } catch (_) {}
  }
  saveOutboxRegistros(outbox);
  if (synced > 0) {
    systemSyncService.publishSystemUpdate('CONFIG', REGISTRO_OPERACIONAL_COLLECTION, { synced }).catch(() => {});
  }
  return synced;
};

if (typeof window !== 'undefined') {
  const tryFlush = () => { void flushPendingRegistrosOperacionais(); };
  window.addEventListener('online', tryFlush);
  window.addEventListener('focus', tryFlush);
}

// Carregar todos os registros do LocalStorage (resiliente para offline)
export const loadLocalRegistrosOperacionais = (): Record<string, RegistroOperacionalGuia> => {
  try {
    const raw = localStorage.getItem(REGISTRO_OPERACIONAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const k of Object.keys(parsed)) {
          if (parsed[k] && parsed[k].cliente) {
            parsed[k].cliente = normalizarNomeCliente(parsed[k].cliente);
          }
        }
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Erro ao carregar registros operacionais do localStorage:', err);
  }
  return {};
};

// Salvar todos os registros no LocalStorage
export const saveLocalRegistrosOperacionais = (records: Record<string, RegistroOperacionalGuia>) => {
  try {
    localStorage.setItem(REGISTRO_OPERACIONAL_STORAGE_KEY, JSON.stringify(records));
  } catch (err) {
    console.warn('Erro ao salvar registros operacionais no localStorage:', err);
  }
};

// Carregar registro de uma guia específica do LocalStorage
export const getLocalRegistroPorGuia = (guiaId: string): RegistroOperacionalGuia | null => {
  const records = loadLocalRegistrosOperacionais();
  return records[guiaId] || null;
};

// Salvar ou atualizar registro de uma guia específica no LocalStorage e no Firestore (com outbox offline resiliente)
export const saveRegistroOperacional = async (registro: RegistroOperacionalGuia): Promise<void> => {
  const atualizado: RegistroOperacionalGuia = {
    ...registro,
    cliente: normalizarNomeCliente(registro.cliente),
    atualizadoEm: new Date().toISOString()
  };

  // 1. Atualiza LocalStorage imediatamente (instantâneo e offline)
  const current = loadLocalRegistrosOperacionais();
  current[registro.guiaId] = atualizado;
  saveLocalRegistrosOperacionais(current);

  try {
    window.dispatchEvent(new CustomEvent('talos_registro_operacional_updated', {
      detail: { guiaId: registro.guiaId }
    }));
  } catch (_) {}

  // 2. Persiste no Firestore (ou enfileira em outbox para reenvio automático na reconexão)
  try {
    if (db) {
      await db.collection(REGISTRO_OPERACIONAL_COLLECTION).doc(atualizado.id).set(atualizado, { merge: true });
      const outbox = loadOutboxRegistros();
      if (outbox[atualizado.id]) {
        delete outbox[atualizado.id];
        saveOutboxRegistros(outbox);
      }
      systemSyncService.publishSystemUpdate('CONFIG', REGISTRO_OPERACIONAL_COLLECTION, { id: atualizado.id }).catch(() => {});
      void flushPendingRegistrosOperacionais();
    }
  } catch (err: any) {
    console.warn('Erro ao sincronizar registro operacional com Firestore (enfileirado em outbox para reenvio):', err);
    const outbox = loadOutboxRegistros();
    outbox[atualizado.id] = atualizado;
    saveOutboxRegistros(outbox);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('talos_registro_operacional_sync_status', {
        detail: {
          pendingCount: Object.keys(outbox).length,
          error: err?.message || 'Alteração salva localmente aguardando reconexão.'
        }
      }));
    }
  }
};

// Configurações padrão oficiais de Chão de Fábrica (até 10 peneiras)
export const DEFAULT_CLASSIFICADOR_PENEIRAS: string[] = [
  '17/18 - 30%',
  '16 - 25%',
  '15 - 20%',
  '14 - 10%',
  'MK - 8%',
  '12/13 - 3%',
  '11 - 2%',
  '10 - 1%',
  'Fundo - 1%',
  '-'
];

export const DEFAULT_MESAS_ELETRONICAS: MesaEletronicaConfigItem[] = [
  { peneira: '17/18', tipoMesa: '1', tipoEletronica: '2' },
  { peneira: '16', tipoMesa: '1', tipoEletronica: '2' },
  { peneira: '15', tipoMesa: '2/3', tipoEletronica: '3/4' },
  { peneira: '14', tipoMesa: '2/3', tipoEletronica: '3/4' },
  { peneira: 'MK', tipoMesa: '2', tipoEletronica: '3' },
  { peneira: '12/13', tipoMesa: '4/5', tipoEletronica: '5/6' },
  { peneira: '11', tipoMesa: '4/5', tipoEletronica: '5/6' },
  { peneira: '10', tipoMesa: '5/6', tipoEletronica: '6/7' },
  { peneira: 'Fundo', tipoMesa: 'Resíduo', tipoEletronica: 'Resíduo' },
  { peneira: '-', tipoMesa: '-', tipoEletronica: '-' }
];

export const formatarNumeroGuiaComBarra = (num?: string): string => {
  if (!num) return '';
  const limpo = num.trim();
  if (limpo.includes('/')) return limpo;
  if (limpo.length >= 6 && /\d{2}$/.test(limpo)) {
    const ano = limpo.slice(-2);
    const prefixo = limpo.slice(0, -2);
    return `${prefixo}/${ano}`;
  }
  return limpo;
};

// Criar estrutura inicial em branco para uma guia da fila
export const criarRegistroOperacionalInicial = (
  guia: GuiaRebeneficio, 
  usuario: string
): RegistroOperacionalGuia => {
  const now = new Date();
  const agoraIso = now.toISOString();

  // Detectar se tem certificação RFA pelo campo certificado
  const isRfa = !!(guia.certificado && /rfa|rainforest/i.test(guia.certificado));

  const abertura: AberturaGuiaData = {
    iniciado: true,
    dataHoraAbertura: agoraIso,
    usuarioAbertura: usuario,
    pesoReferenciaSacaKg: 60, // Padrão homologado inicial: 60kg por saca
    quantidadePrevistaSacas: guia.quantidadeSacas || 0,
    guiaServicoFormatada: formatarNumeroGuiaComBarra(guia.numeroGuia),
    certificadoRfaConfirmado: isRfa,
    classificadorPeneirasAlvo: [...DEFAULT_CLASSIFICADOR_PENEIRAS],
    mesasEletronicas: DEFAULT_MESAS_ELETRONICAS.map(m => ({ ...m })),
    peneirasAlvo: ['16/18', '14/15', 'Moca', 'Fundo'],
    distribuicaoPercentualPrevista: {
      '16/18': 60,
      '14/15': 20,
      'Moca': 10,
      'Fundo': 10
    },
    parametrosReferencia: {
      defeitosMaximos: 12,
      umidadeAlvo: 11.5,
      tipoCafe: 'Arábica Bica Corrida'
    },
    instrucoesMaquinacao: guia.observacoes ? `Observações da fila: ${guia.observacoes}` : 'Processamento padrão de rebenefício. Atentar para corte de peneiras e regulagem das mesas densimétricas conforme instrução técnica.',
    observacoesQualidade: 'Acompanhar padrão de bebida e monitorar defeitos de catação e umidade durante o rebenefício.',
    observacoes: guia.observacoes || '',
    statusAbertura: 'RASCUNHO'
  };

  return {
    id: `reg-op-${guia.id}`,
    guiaId: guia.id,
    numeroGuia: guia.numeroGuia,
    cliente: normalizarNomeCliente(guia.depositante),
    certificacaoRfa: isRfa,
    volumeProgramadoSacas: guia.quantidadeSacas || 0,
    abertura,
    inspecoes: {
      liberacaoLinha: [],
      preLimpeza: [],
      classificador: [],
      mesaDensimetrica: [],
      selecionadorasOpticas: []
    },
    producao: {
      bags: [],
      resultados: []
    },
    paradas: [],
    quebrasPerdas: {
      limitePercentualReferencia: 0.23, // 0,23% de referência
      itens: []
    },
    fechamentosDiarios: [],
    fechamentoFinal: null,
    statusGeral: 'EM_ANDAMENTO',
    criadoEm: agoraIso,
    atualizadoEm: agoraIso,
    criadoPor: usuario,
    atualizadoPor: usuario
  };
};

// ============================================================================
// FUNÇÕES DE CÁLCULOS AUTOMÁTICOS
// ============================================================================

// Calcular duração em minutos a partir de dois horários HH:mm
export const calcularDuracaoMinutos = (horaInicio: string, horaTermino: string): number => {
  if (!horaInicio || !horaTermino) return 0;
  const [h1, m1] = horaInicio.split(':').map(Number);
  const [h2, m2] = horaTermino.split(':').map(Number);
  if (isNaN(h1) || isNaN(m1) || isNaN(h2) || isNaN(m2)) return 0;

  const total1 = h1 * 60 + m1;
  const total2 = h2 * 60 + m2;
  const dif = total2 - total1;
  return dif >= 0 ? dif : (dif + 1440); // Ajuste caso passe da meia-noite
};

// Formatar minutos para string legível "Xh Ymin"
export const formatarMinutosParaHorasStr = (minutos: number): string => {
  if (!minutos || minutos <= 0) return '0 min';
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
};

// Consolidar acumulados de produção
export interface ProducaoAcumuladaTotais {
  totalBags: number;
  totalPesoKg: number;
  totalSacasEquivalentes: number;
  producaoLiquidaSacas: number;
  reaproveitamentoSacas: number;
  repasseSacas: number;
  totalPorPeneira: Record<string, { bags: number; pesoKg: number; sacas: number }>;
}

export const calcularTotaisProducao = (
  registro: RegistroOperacionalGuia
): ProducaoAcumuladaTotais => {
  const pesoRef = registro.abertura.pesoReferenciaSacaKg > 0 ? registro.abertura.pesoReferenciaSacaKg : 60;
  const bags = registro.producao?.bags || [];
  const resultados = registro.producao?.resultados || [];

  let totalBags = bags.length;
  let totalPesoKg = 0;
  let totalSacasEquivalentes = 0;
  const totalPorPeneira: Record<string, { bags: number; pesoKg: number; sacas: number }> = {};

  for (const b of bags) {
    const peso = Number(b.pesoKg) || 0;
    const sacas = pesoRef > 0 ? peso / pesoRef : 0;
    totalPesoKg += peso;
    totalSacasEquivalentes += sacas;

    const pen = b.peneira || 'Não informada';
    if (!totalPorPeneira[pen]) {
      totalPorPeneira[pen] = { bags: 0, pesoKg: 0, sacas: 0 };
    }
    totalPorPeneira[pen].bags += 1;
    totalPorPeneira[pen].pesoKg += peso;
    totalPorPeneira[pen].sacas += sacas;
  }

  // Separar resultados por tipo de produção para não duplicar
  let producaoLiquidaSacas = 0;
  let reaproveitamentoSacas = 0;
  let repasseSacas = 0;

  for (const r of resultados) {
    const q = Number(r.quantidadeSacas) || 0;
    if (r.tipoProducao === 'Produção') {
      producaoLiquidaSacas += q;
    } else if (r.tipoProducao === 'Reaproveitamento') {
      reaproveitamentoSacas += q;
    } else if (r.tipoProducao === 'Repasse') {
      repasseSacas += q;
    }
  }

  // Se houver sacas de bags lançados e nenhum resultado avulso, usa o total de bags como produção líquida
  if (producaoLiquidaSacas === 0 && totalSacasEquivalentes > 0) {
    producaoLiquidaSacas = totalSacasEquivalentes;
  }

  return {
    totalBags,
    totalPesoKg: Number(totalPesoKg.toFixed(2)),
    totalSacasEquivalentes: Number(totalSacasEquivalentes.toFixed(2)),
    producaoLiquidaSacas: Number(producaoLiquidaSacas.toFixed(2)),
    reaproveitamentoSacas: Number(reaproveitamentoSacas.toFixed(2)),
    repasseSacas: Number(repasseSacas.toFixed(2)),
    totalPorPeneira
  };
};

// Consolidar tempo de paradas e produtividade
export interface MetricasProdutividadeGuia {
  volumePrevistoSacas: number;
  volumeProduzidoSacas: number;
  volumeRestanteSacas: number;
  percentualAvanco: number;
  horasParadasTotal: number;
  minutosParadosTotal: number;
  horasProdutivasTotal: number;
  ritmoMedioSacasHora: number | null; // null quando dados insuficientes
  producaoProjetadaFinal: number | null; // null quando dados insuficientes
  horasRestantesEstimadas: number | null;
  perdasRegistradasKg: number;
  perdasRegistradasSacas: number;
  perdasPercentualEfetivo: number;
}

export const calcularProdutividadeGuia = (
  registro: RegistroOperacionalGuia,
  horasOperacionaisDisponiveisNoDia: number = 8.8
): MetricasProdutividadeGuia => {
  const pesoRef = registro.abertura.pesoReferenciaSacaKg > 0 ? registro.abertura.pesoReferenciaSacaKg : 60;
  const volumePrevistoSacas = Number(registro.abertura.quantidadePrevistaSacas) || Number(registro.volumeProgramadoSacas) || 0;
  
  const totaisProd = calcularTotaisProducao(registro);
  const volumeProduzidoSacas = totaisProd.producaoLiquidaSacas;
  const volumeRestanteSacas = Math.max(0, volumePrevistoSacas - volumeProduzidoSacas);
  const percentualAvanco = volumePrevistoSacas > 0 ? Math.min(100, (volumeProduzidoSacas / volumePrevistoSacas) * 100) : 0;

  // Paradas
  const paradas = registro.paradas || [];
  let minutosParadosTotal = 0;
  for (const p of paradas) {
    minutosParadosTotal += Number(p.duracaoMinutos) || 0;
  }
  const horasParadasTotal = minutosParadosTotal / 60;

  // Horas produtivas: calculadas a partir dos turnos/dias apontados ou estimadas
  let minutosProdutivosApontados = 0;
  for (const b of (registro.producao?.bags || [])) {
    if (b.horaInicio && b.horaTermino) {
      minutosProdutivosApontados += calcularDuracaoMinutos(b.horaInicio, b.horaTermino);
    }
  }

  let horasProdutivasTotal = minutosProdutivosApontados > 0 
    ? minutosProdutivosApontados / 60 
    : Math.max(0, horasOperacionaisDisponiveisNoDia - horasParadasTotal);

  // Ritmo Médio (sacas / hora)
  let ritmoMedioSacasHora: number | null = null;
  let producaoProjetadaFinal: number | null = null;
  let horasRestantesEstimadas: number | null = null;

  if (horasProdutivasTotal > 0.5 && volumeProduzidoSacas > 0) {
    ritmoMedioSacasHora = Number((volumeProduzidoSacas / horasProdutivasTotal).toFixed(2));
    
    // Projeção: Produção atual + (ritmo * horas restantes disponíveis)
    const horasRestantesDisponiveis = Math.max(0, horasOperacionaisDisponiveisNoDia - horasProdutivasTotal);
    producaoProjetadaFinal = Number((volumeProduzidoSacas + (ritmoMedioSacasHora * horasRestantesDisponiveis)).toFixed(2));
    
    if (ritmoMedioSacasHora > 0) {
      horasRestantesEstimadas = Number((volumeRestanteSacas / ritmoMedioSacasHora).toFixed(1));
    }
  }

  // Quebras e perdas
  const perdasItens = registro.quebrasPerdas?.itens || [];
  let perdasRegistradasKg = 0;
  for (const it of perdasItens) {
    perdasRegistradasKg += Number(it.pesoKg) || 0;
  }
  const perdasRegistradasSacas = pesoRef > 0 ? perdasRegistradasKg / pesoRef : 0;
  const pesoTotalEntradaKg = volumePrevistoSacas * pesoRef;
  const perdasPercentualEfetivo = pesoTotalEntradaKg > 0 ? (perdasRegistradasKg / pesoTotalEntradaKg) * 100 : 0;

  return {
    volumePrevistoSacas: Number(volumePrevistoSacas.toFixed(2)),
    volumeProduzidoSacas: Number(volumeProduzidoSacas.toFixed(2)),
    volumeRestanteSacas: Number(volumeRestanteSacas.toFixed(2)),
    percentualAvanco: Number(percentualAvanco.toFixed(1)),
    horasParadasTotal: Number(horasParadasTotal.toFixed(2)),
    minutosParadosTotal,
    horasProdutivasTotal: Number(horasProdutivasTotal.toFixed(2)),
    ritmoMedioSacasHora,
    producaoProjetadaFinal,
    horasRestantesEstimadas,
    perdasRegistradasKg: Number(perdasRegistradasKg.toFixed(2)),
    perdasRegistradasSacas: Number(perdasRegistradasSacas.toFixed(2)),
    perdasPercentualEfetivo: Number(perdasPercentualEfetivo.toFixed(3))
  };
};

// Balanço de Massa
export const calcularBalancoMassa = (
  registro: RegistroOperacionalGuia
): BalancoMassaResultado => {
  const pesoRef = registro.abertura.pesoReferenciaSacaKg > 0 ? registro.abertura.pesoReferenciaSacaKg : 60;
  const volumeInicialSacas = Number(registro.abertura.quantidadePrevistaSacas) || Number(registro.volumeProgramadoSacas) || 0;
  const totais = calcularTotaisProducao(registro);

  // Perdas em sacas
  const perdasItens = registro.quebrasPerdas?.itens || [];
  let perdasKg = 0;
  for (const it of perdasItens) {
    perdasKg += Number(it.pesoKg) || 0;
  }
  const perdasSacas = pesoRef > 0 ? perdasKg / pesoRef : 0;

  const totalSaidasSacas = totais.producaoLiquidaSacas + totais.repasseSacas + totais.reaproveitamentoSacas + perdasSacas;
  const diferencaMassaSacas = Number((volumeInicialSacas - totalSaidasSacas).toFixed(2));
  const diferencaPercentual = volumeInicialSacas > 0 ? Math.abs(diferencaMassaSacas / volumeInicialSacas) * 100 : 0;

  let status: 'Equilibrado' | 'Alerta' | 'Divergente' = 'Equilibrado';
  if (diferencaPercentual > 2.0) {
    status = 'Divergente';
  } else if (diferencaPercentual > 0.5) {
    status = 'Alerta';
  }

  return {
    volumeInicialSacas: Number(volumeInicialSacas.toFixed(2)),
    producaoLiquidaSacas: totais.producaoLiquidaSacas,
    repasseSacas: totais.repasseSacas,
    reaproveitamentoSacas: totais.reaproveitamentoSacas,
    totalSaidasSacas: Number(totalSaidasSacas.toFixed(2)),
    diferencaMassaSacas,
    diferencaPercentual: Number(diferencaPercentual.toFixed(2)),
    status
  };
};
