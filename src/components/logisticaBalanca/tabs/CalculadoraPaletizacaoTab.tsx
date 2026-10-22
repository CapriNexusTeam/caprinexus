// src/components/logisticaBalanca/tabs/CalculadoraPaletizacaoTab.tsx
// Calculadora de Paletização de Café • Padrão Homologado Capricornio Coffees
// Inspirado na solução oficial de Wilian Junior (https://wilianjcr.github.io/Calculadora-de-paletiza-o/)

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Box,
  Layers,
  Scale,
  Truck,
  Printer,
  Copy,
  Share2,
  Check,
  AlertCircle,
  RefreshCw,
  Trash2,
  Sliders,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ArrowRight,
  Download,
  Info,
  SlidersHorizontal,
  History,
  FileSpreadsheet,
  Container,
  Globe,
  Anchor,
  Ship,
  FileCheck,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { useNotify } from '../../../context/NotificationContext';
import { PaleteVisualizador3D } from '../components/PaleteVisualizador3D';
import {
  generateCapricornioExportacaoPdf,
  downloadPdfBlob,
  visualizarOuImprimirPdf,
  sanitizeFileName
} from '../../patioLogistica/capriPdfGenerator';

export interface ItemPaleteCalculado {
  index: number;
  numero: number;
  volumes: number;
  capacidade: number;
  isCompleto: boolean;
  porcentagem: number;
  camadas: number;
  alturaMetros: number;
  pesoSacasKg: number;
  pesoVacuoKg: number;
  pesoPaleteKg: number;
  pesoTotalKg: number;
  qtdSacas: number;
  qtdVacuo: number;
  isVacuo: boolean;
  isMisto: boolean;
  tipo: 30 | 60;
  titulo: string;
  badgeStatus: string;
  multiplicador?: number;
}

// Alturas oficiais por lastro (cm) para sacas 30kg (até 8 camadas) e 60kg (até 5 camadas)
const ALTURAS_PADRAO_CM: Record<30 | 60, number[]> = {
  30: [0, 28, 46, 64, 82, 99, 117, 135, 153],
  60: [0, 34, 54, 75, 95, 116]
};

export interface ModeloPalete {
  id: string;
  name: string;
  width: number;       // metros (ex: 1.20)
  length: number;      // metros (ex: 1.00)
  palletHeight: number;// metros (ex: 0.13)
  weight: number;      // kg (ex: 25)
  cap30: number;       // sacas (ex: 40)
  height30: number;    // metros (ex: 1.53)
  cap60: number;       // sacas (ex: 10)
  height60: number;    // metros (ex: 1.16)
}

const MODELO_PADRAO_CAPRICORNIO: ModeloPalete = {
  id: 'padrao',
  name: 'Padrão Capricornio (1,20 × 1,00 m)',
  width: 1.20,
  length: 1.00,
  palletHeight: 0.13,
  weight: 25,
  cap30: 40,
  height30: 1.53,
  cap60: 10,
  height60: 1.16
};

// =========================================================
// DEFINIÇÕES & ESPECIFICAÇÕES OFICIAIS DE CONTÊINERES (EXPORTAÇÃO)
// =========================================================
export type TipoContainer = '20_dry' | '40_dry' | '40_hc';

export interface EspecificacaoContainer {
  id: TipoContainer;
  nome: string;
  sigla: string;
  tipoRotulo: string;
  descricao: string;
  medidasInternas: { comp: number; larg: number; alt: number }; // metros
  volumeM3: number;
  taraKg: number;
  maxGrossKg: number;
  payloadMaxKg: number;
  limitePraticoCafeKg: number;
  padroesSacas60: number[];
  padroesSacas30: number[];
  capacidadePaletesPiso: number;
  tagDestaque: string;
}

export const ESPECIFICACOES_CONTAINERS: Record<TipoContainer, EspecificacaoContainer> = {
  '20_dry': {
    id: '20_dry',
    nome: "Contêiner 20' Dry (Standard)",
    sigla: "20' DRY",
    tipoRotulo: 'Dry Box Padrão Café',
    descricao: 'Padrão ouro oficial para exportação de café verde em grão (Santos, Paranaguá e Rio de Janeiro).',
    medidasInternas: { comp: 5.90, larg: 2.35, alt: 2.39 },
    volumeM3: 33.2,
    taraKg: 2200,
    maxGrossKg: 30480,
    payloadMaxKg: 28280,
    limitePraticoCafeKg: 21600, // 360 sacas de 60kg
    padroesSacas60: [320, 330, 340, 360],
    padroesSacas30: [640, 680, 700, 720],
    capacidadePaletesPiso: 10,
    tagDestaque: 'PADRÃO SANTOS (OFICIAL)'
  },
  '40_dry': {
    id: '40_dry',
    nome: "Contêiner 40' Dry (Standard)",
    sigla: "40' DRY",
    tipoRotulo: 'Dry Box Carga Seca Longo',
    descricao: 'Utilizado para lotes especiais maiores, sacarias volumosas e cafés torrados/industrializados.',
    medidasInternas: { comp: 12.03, larg: 2.35, alt: 2.39 },
    volumeM3: 67.7,
    taraKg: 3750,
    maxGrossKg: 30480,
    payloadMaxKg: 26730,
    limitePraticoCafeKg: 24000,
    padroesSacas60: [360, 400],
    padroesSacas30: [720, 800],
    capacidadePaletesPiso: 20,
    tagDestaque: 'GRANDE VOLUME'
  },
  '40_hc': {
    id: '40_hc',
    nome: "Contêiner 40' High Cube (HC)",
    sigla: "40' HC",
    tipoRotulo: 'Carga Alta (2,69m de Altura)',
    descricao: 'Maior altura interna livre (2,69m). Indicado para cargas paletizadas duplas e caixas vácuo.',
    medidasInternas: { comp: 12.03, larg: 2.35, alt: 2.69 },
    volumeM3: 76.4,
    taraKg: 3900,
    maxGrossKg: 30480,
    payloadMaxKg: 26580,
    limitePraticoCafeKg: 24000,
    padroesSacas60: [360, 400],
    padroesSacas30: [720, 800],
    capacidadePaletesPiso: 20,
    tagDestaque: 'ALTURA EXTRA'
  }
};

// =========================================================
// EMBALAGENS OFICIAIS DE EXPORTAÇÃO (JUTA, PAPERS, VDP, GRAINPRO)
// =========================================================
export type TipoEmbalagemExport = 
  | 'juta_60'
  | 'paper_60'
  | 'paper_30'
  | 'vdp_folha_30'
  | 'vdp_folha_60';

export interface EmbalagemExportSpec {
  id: TipoEmbalagemExport;
  nome: string;
  categoria: 'Juta' | 'Paper' | 'VDP Folha';
  pesoNominalKg: 30 | 60;
  taraEmbalagemKg: number;
  volumeM3: number;
  descricao: string;
  tagDestaque: string;
}

export const EMBALAGENS_EXPORT_SPECS: Record<TipoEmbalagemExport, EmbalagemExportSpec> = {
  'juta_60': {
    id: 'juta_60',
    nome: 'Juta 60 kg',
    categoria: 'Juta',
    pesoNominalKg: 60,
    taraEmbalagemKg: 0.50,
    volumeM3: 0.088,
    descricao: 'Saca clássica de juta para exportação de café em grão.',
    tagDestaque: 'JUTA'
  },
  'paper_60': {
    id: 'paper_60',
    nome: 'Paper 60 kg',
    categoria: 'Paper',
    pesoNominalKg: 60,
    taraEmbalagemKg: 0.40,
    volumeM3: 0.085,
    descricao: 'Saca paper multi-folhas com barreira anti-umidade.',
    tagDestaque: 'PAPER'
  },
  'paper_30': {
    id: 'paper_30',
    nome: 'Paper 30 kg',
    categoria: 'Paper',
    pesoNominalKg: 30,
    taraEmbalagemKg: 0.25,
    volumeM3: 0.043,
    descricao: 'Saca paper de 30 kg para cafés especiais e microlotes.',
    tagDestaque: 'PAPER'
  },
  'vdp_folha_30': {
    id: 'vdp_folha_30',
    nome: 'VDP Folha 30 kg',
    categoria: 'VDP Folha',
    pesoNominalKg: 30,
    taraEmbalagemKg: 0.35,
    volumeM3: 0.040,
    descricao: 'Vácuo Dupla Parede (VDP Folha) para conservação superior.',
    tagDestaque: 'VDP FOLHA'
  },
  'vdp_folha_60': {
    id: 'vdp_folha_60',
    nome: 'VDP Folha 60 kg',
    categoria: 'VDP Folha',
    pesoNominalKg: 60,
    taraEmbalagemKg: 0.60,
    volumeM3: 0.082,
    descricao: 'Saca VDP com barreira dupla de alta vedação contra oxigênio.',
    tagDestaque: 'VDP FOLHA'
  }
};

// =========================================================
// EMBALAGENS A VÁCUO COMPLEMENTARES (ESTUFAGEM MISTA)
// =========================================================
export type TipoVacuoComplementar = 10 | 12 | 20 | 30;

export interface VacuoSpec {
  kgPorCaixa: TipoVacuoComplementar;
  rotulo: string;
  taraCaixaKg: number;
  volumeM3: number;
  descricao: string;
}

export const VACUO_SPECS: Record<TipoVacuoComplementar, VacuoSpec> = {
  10: {
    kgPorCaixa: 10,
    rotulo: 'Caixa Vácuo 10 kg',
    taraCaixaKg: 0.45,
    volumeM3: 0.016,
    descricao: 'Caixa com 2 tijolos a vácuo de 5 kg.'
  },
  12: {
    kgPorCaixa: 12,
    rotulo: 'Caixa Vácuo 12 kg (Padrão Capricornio)',
    taraCaixaKg: 0.50,
    volumeM3: 0.019,
    descricao: 'Padrão ouro oficial (2 tijolos de 6 kg ou 1 de 12 kg).'
  },
  20: {
    kgPorCaixa: 20,
    rotulo: 'Caixa Vácuo 20 kg',
    taraCaixaKg: 0.70,
    volumeM3: 0.030,
    descricao: 'Caixa reforçada com 2 tijolos a vácuo de 10 kg.'
  },
  30: {
    kgPorCaixa: 30,
    rotulo: 'Caixa Vácuo / VDP 30 kg',
    taraCaixaKg: 0.90,
    volumeM3: 0.042,
    descricao: 'Caixa master com embalagem a vácuo de alta barreira.'
  }
};

/**
 * Helper oficial para calcular altura (em cm) com base no tipo da saca, camadas e modelo do palete.
 * Declarado no escopo do módulo para garantir inicialização prévia e eliminar qualquer Temporal Dead Zone (TDZ).
 */
export function calcularAltura(type: 30 | 60, layers: number, model: ModeloPalete): number {
  if (model.id === 'padrao') {
    const lista = ALTURAS_PADRAO_CM[type];
    return lista[Math.min(layers, lista.length - 1)] || lista[lista.length - 1];
  }
  const per = type === 30 ? 5 : 2;
  const cap = type === 30 ? model.cap30 : model.cap60;
  const full = type === 30 ? model.height30 : model.height60;
  const maxLayers = Math.ceil(cap / per);
  const base = model.palletHeight;
  return Math.round((base + (full - base) * (layers / maxLayers)) * 100);
}

export interface CalculoPaletizacaoRecord {
  code: string;
  date: string;
  dateText: string;
  pedido: string;      // Contrato
  cliente: string;
  placa: string;
  responsavel: string;
  conferidoPor: string;
  observacoes: string;
  type: 30 | 60;       // Tipo da saca
  q: number;           // Quantidade de sacas
  usarVacuo: boolean;
  vacuumQty: number;   // Quantidade de caixas a vácuo
  vacuumUnit: 10 | 12; // 10 ou 12 kg
  vacuumWeight: number;
  totalPositions: number;
  cap: number;
  full: number;        // Paletes completos
  rem: number;         // Sobra
  total: number;       // Total de paletes necessários
  last: number;        // Posições no último palete
  per: number;         // Sacas por lastro completo
  layers: number;      // Camadas no último palete
  lastLayer: number;   // Volumes no último lastro
  lastSacks: number;
  lastVacuum: number;
  h: number;           // Altura em cm
  sacksWeight: number; // Peso das sacas
  palletWeight: number;// Peso dos paletes de madeira
  grossWeight: number; // Peso bruto total
  generatedBy: string;
  model: ModeloPalete;
}

const STORAGE_PALETES_MODELS = 'capri_nexus_paletes_models';
const STORAGE_PALETES_HISTORICO = 'capri_nexus_paletes_history';

export const CalculadoraPaletizacaoTab: React.FC = () => {
  const { user } = useAuth();
  const { notify } = useNotify();

  // Sub-visão interna: 'calculadora' | 'exportacao' | 'comparador' | 'modelos' | 'historico'
  const [subVisao, setSubVisao] = useState<'calculadora' | 'exportacao' | 'comparador' | 'modelos' | 'historico'>('calculadora');

  // Estados da Calculadora de Exportação (Contêiner)
  const [tipoContainer, setTipoContainer] = useState<TipoContainer>('20_dry');
  const [tipoEmbalagemExport, setTipoEmbalagemExport] = useState<TipoEmbalagemExport>('juta_60');
  const [filtroPesoEmbalagem, setFiltroPesoEmbalagem] = useState<'todos' | 60 | 30>('todos');
  const [tipoSacaExport, setTipoSacaExport] = useState<30 | 60>(60);
  const [qtdSacasExport, setQtdSacasExport] = useState<number | ''>(320);
  const [modoEstufagemExport, setModoEstufagemExport] = useState<'liner' | 'paletizado'>('liner');
  const [contratoExport, setContratoExport] = useState('');
  const [clienteExport, setClienteExport] = useState('');
  const [portoDestino, setPortoDestino] = useState('Santos (SP)');
  const [bookingNavio, setBookingNavio] = useState('');
  const [temForracaoLiner, setTemForracaoLiner] = useState(true);
  const [desumidificadorSacas, setDesumidificadorSacas] = useState(true);

  // Estados de Aproveitamento com Vácuo (Carga Mista)
  const [usarVacuoExport, setUsarVacuoExport] = useState(false);
  const [tipoVacuoExport, setTipoVacuoExport] = useState<TipoVacuoComplementar>(12);
  const [qtdCaixasVacuoExport, setQtdCaixasVacuoExport] = useState<number | ''>(0);

  // Modelos de palete cadastrados
  const [modelos, setModelos] = useState<ModeloPalete[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PALETES_MODELS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_) {}
    return [MODELO_PADRAO_CAPRICORNIO];
  });

  const [selectedModelId, setSelectedModelId] = useState<string>('padrao');
  const activeModel = useMemo(() => {
    return modelos.find(m => m.id === selectedModelId) || MODELO_PADRAO_CAPRICORNIO;
  }, [modelos, selectedModelId]);

  // Histórico de cálculos
  const [historico, setHistorico] = useState<CalculoPaletizacaoRecord[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_PALETES_HISTORICO);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (_) {}
    return [];
  });

  // Campos do Formulário da Operação
  const [pedido, setPedido] = useState('');
  const [cliente, setCliente] = useState('');
  const [placa, setPlaca] = useState('');
  const [responsavel, setResponsavel] = useState(() => user?.username || 'Pedro Silvério');
  const [conferidoPor, setConferidoPor] = useState('Wilian Junior');
  const [observacoes, setObservacoes] = useState('');

  // Carga
  const [tipoSaca, setTipoSaca] = useState<30 | 60>(30);
  const [quantidadeSacas, setQuantidadeSacas] = useState<number | ''>(0);

  // Vácuo
  const [usarVacuo, setUsarVacuo] = useState(false);
  const [quantidadeVacuo, setQuantidadeVacuo] = useState<number | ''>(0);
  const [pesoVacuo, setPesoVacuo] = useState<10 | 12>(10);

  // Resultado do cálculo ativo
  const [resultadoAtivo, setResultadoAtivo] = useState<CalculoPaletizacaoRecord | null>(null);

  // Modo de visualização do empilhamento: '3d' realista ou '2d' esquema tradicional
  const [modoVisualizacaoPalete, setModoVisualizacaoPalete] = useState<'3d' | '2d'>('3d');
  const [palete3dIndex, setPalete3dIndex] = useState<number>(0);
  // 'resumido' = Padrão 2D com Palete Completo (xN iguais) + Último Palete; 'todos' = Lista de todos os paletes individuais
  const [modoSelecaoPalete3d, setModoSelecaoPalete3d] = useState<'resumido' | 'todos'>('resumido');

  // Lista detalhada de todos os paletes individuais da operação para navegação 3D e inspeção
  const listaPaletes: ItemPaleteCalculado[] = useMemo(() => {
    if (!resultadoAtivo) return [];

    const list: ItemPaleteCalculado[] = [];
    let remainingSacas = resultadoAtivo.q;
    let remainingVacuo = resultadoAtivo.vacuumQty;
    const cap = resultadoAtivo.cap;
    const per = resultadoAtivo.per;
    const model = resultadoAtivo.model;
    const tipo = resultadoAtivo.type;

    for (let p = 1; p <= resultadoAtivo.total; p++) {
      // Aloca sacas neste palete até a capacidade máxima
      const sacasNestePalete = Math.min(remainingSacas, cap);
      remainingSacas = Math.max(0, remainingSacas - sacasNestePalete);

      // Aloca caixas a vácuo no espaço restante do palete
      const espacoRestante = cap - sacasNestePalete;
      const vacuoNestePalete = Math.min(remainingVacuo, espacoRestante);
      remainingVacuo = Math.max(0, remainingVacuo - vacuoNestePalete);

      const volumes = sacasNestePalete + vacuoNestePalete;
      const isCompleto = volumes === cap;
      const porcentagem = Math.round((volumes / cap) * 100);

      // Camadas rigorosamente sincronizadas com o modelo 2D
      const camadas = isCompleto 
        ? (tipo === 30 ? 8 : 5) 
        : (Math.ceil(volumes / per) || 1);

      // Altura em metros 100% condizente com o modelo 2D
      let alturaMetros: number;
      if (isCompleto) {
        alturaMetros = tipo === 30 ? model.height30 : model.height60;
      } else if (p === resultadoAtivo.total && resultadoAtivo.rem > 0) {
        alturaMetros = resultadoAtivo.h / 100;
      } else {
        alturaMetros = Math.max(0.30, calcularAltura(tipo, camadas, model) / 100);
      }

      const pesoSacasKg = sacasNestePalete * tipo;
      const pesoVacuoKg = vacuoNestePalete * resultadoAtivo.vacuumUnit;
      const pesoPaleteKg = model.weight;
      const pesoTotalKg = pesoSacasKg + pesoVacuoKg + pesoPaleteKg;

      const isVacuoPuro = sacasNestePalete === 0 && vacuoNestePalete > 0;
      const isMisto = sacasNestePalete > 0 && vacuoNestePalete > 0;

      let titulo = `Palete ${p} de ${resultadoAtivo.total}`;
      let badgeStatus = '';
      const multiplicador = isCompleto ? resultadoAtivo.full : 1;

      if (isCompleto) {
        if (resultadoAtivo.full > 1) {
          titulo = `Palete Padrão Completo (× ${resultadoAtivo.full} iguais)`;
          badgeStatus = `× ${resultadoAtivo.full} IGUAIS • 100% CHEIO`;
        } else {
          titulo = `Palete 1 de 1 (100% Completo)`;
          badgeStatus = '100% OCUPADO';
        }
      } else {
        titulo = `Último Palete (${volumes} volumes)`;
        badgeStatus = `INCOMPLETO (${cap - volumes} VAGAS)`;
      }

      list.push({
        index: p - 1,
        numero: p,
        volumes,
        capacidade: cap,
        isCompleto,
        porcentagem,
        camadas,
        alturaMetros,
        pesoSacasKg,
        pesoVacuoKg,
        pesoPaleteKg,
        pesoTotalKg,
        qtdSacas: sacasNestePalete,
        qtdVacuo: vacuoNestePalete,
        isVacuo: isVacuoPuro,
        isMisto,
        tipo,
        titulo,
        badgeStatus,
        multiplicador
      });
    }

    return list;
  }, [resultadoAtivo]);

  const paleteAtivo = listaPaletes[palete3dIndex] || listaPaletes[0];

  // Estado da ferramenta de comparação (30kg vs 60kg)
  const [compararPesoKg, setCompararPesoKg] = useState<number | ''>(12000);

  // Filtro de busca do histórico
  const [buscaHistorico, setBuscaHistorico] = useState('');

  // Persistir modelos e histórico no LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PALETES_MODELS, JSON.stringify(modelos));
    } catch (_) {}
  }, [modelos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PALETES_HISTORICO, JSON.stringify(historico));
    } catch (_) {}
  }, [historico]);

  // Função principal de cálculo da paletização
  const executarCalculo = (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    const q = Number(quantidadeSacas) || 0;
    const vQty = usarVacuo ? Number(quantidadeVacuo) || 0 : 0;

    if (q < 0 || !Number.isInteger(q)) {
      notify.error('Informe uma quantidade válida de sacas (zero ou número inteiro positivo).');
      return;
    }

    if (vQty < 0 || !Number.isInteger(vQty)) {
      notify.error('Informe uma quantidade válida de caixas a vácuo (zero ou número inteiro positivo).');
      return;
    }

    if (q === 0 && vQty === 0) {
      if (usarVacuo) {
        notify.error('Informe uma quantidade de caixas a vácuo ou sacas maior que zero.');
      } else {
        notify.error('Informe uma quantidade de sacas maior que zero ou marque a opção de caixas a vácuo.');
      }
      return;
    }

    const vUnit = pesoVacuo;
    const vWeight = vQty * vUnit;

    const cap = tipoSaca === 30 ? activeModel.cap30 : activeModel.cap60;
    const totalPositions = q + vQty;

    const full = Math.floor(totalPositions / cap);
    const rem = totalPositions % cap;
    const total = full + (rem ? 1 : 0);
    const last = rem || cap;

    const per = tipoSaca === 30 ? 5 : 2;
    const layers = Math.ceil(last / per);
    const lastLayer = last % per || per;

    const lastVacuum = Math.min(vQty, last);
    const lastSacks = Math.max(0, last - lastVacuum);

    const calcH = Math.max(calcularAltura(tipoSaca, layers, activeModel), lastVacuum ? 54 : 0);

    const sacksWeight = q * tipoSaca;
    const palletWeight = total * activeModel.weight;
    const grossWeight = sacksWeight + vWeight + palletWeight;

    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const code = `CAP-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

    const novoCalculo: CalculoPaletizacaoRecord = {
      code,
      date: now.toISOString(),
      dateText: now.toLocaleString('pt-BR'),
      pedido: pedido.trim() || 'Não informado',
      cliente: cliente.trim() || 'Não informado',
      placa: placa.trim().toUpperCase() || 'Não informado',
      responsavel: responsavel.trim() || (user?.username || 'Operador Balança'),
      conferidoPor: conferidoPor.trim() || 'Não informado',
      observacoes: observacoes.trim() || 'Não informado',
      type: tipoSaca,
      q,
      usarVacuo,
      vacuumQty: vQty,
      vacuumUnit: vUnit,
      vacuumWeight: vWeight,
      totalPositions,
      cap,
      full,
      rem,
      total,
      last,
      per,
      layers,
      lastLayer,
      lastSacks,
      lastVacuum,
      h: calcH,
      sacksWeight,
      palletWeight,
      grossWeight,
      generatedBy: user?.username || user?.email || 'Operador Balança',
      model: { ...activeModel }
    };

    setResultadoAtivo(novoCalculo);
    setPalete3dIndex(0);
    setHistorico(prev => [novoCalculo, ...prev.filter(h => h.code !== novoCalculo.code)].slice(0, 100));
    notify.success(`Plano de paletização gerado: ${total} palete(s) calculado(s)!`);

    // Rolagem suave para o resultado
    setTimeout(() => {
      const el = document.getElementById('resultado-paletizacao');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  // Texto formatado para WhatsApp e Clipboard
  const gerarResumoTexto = (d: CalculoPaletizacaoRecord): string => {
    const complete = d.rem ? d.full : Math.max(0, d.total - 1);
    const last = d.rem || d.cap;
    const situation = d.rem
      ? (d.total === 1 ? `1 palete incompleto com ${last} volumes` : `${complete} palete(s) completo(s) e 1 com ${last} volumes`)
      : `${d.total} palete(s) completo(s)`;

    return `📦 *CAPRICORNIO COFFEES • PLANO DE PALETIZAÇÃO*\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `🏷️ *Código:* ${d.code}\n` +
      `📄 *Contrato:* ${d.pedido}\n` +
      `🏢 *Cliente:* ${d.cliente}\n` +
      `🚛 *Veículo/Placa:* ${d.placa}\n\n` +
      (d.q > 0 ? `☕ *Sacas:* ${d.q.toLocaleString('pt-BR')} de ${d.type} kg\n` : '') +
      (d.vacuumQty ? `📦 *Caixas a Vácuo:* ${d.vacuumQty} de ${d.vacuumUnit} kg (${d.vacuumWeight.toLocaleString('pt-BR')} kg)\n` : '') +
      `🪵 *Paletização:* ${situation}\n` +
      `📐 *Último Palete:* ${d.layers} camada(s) · ${(d.h / 100).toFixed(2).replace('.', ',')} m\n` +
      (d.sacksWeight > 0 ? `⚖️ *Peso das Sacas:* ${d.sacksWeight.toLocaleString('pt-BR')} kg\n` : '') +
      (d.vacuumQty ? `📦 *Peso Vácuo:* ${d.vacuumWeight.toLocaleString('pt-BR')} kg\n` : '') +
      `🪵 *Peso Paletes:* ${d.palletWeight.toLocaleString('pt-BR')} kg (${d.total} × ${d.model.weight} kg)\n` +
      `✅ *PESO BRUTO TOTAL:* ${d.grossWeight.toLocaleString('pt-BR')} kg (${(d.grossWeight / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 3 })} t)\n\n` +
      `👤 *Responsável:* ${d.responsavel}\n` +
      `🔍 *Conferido por:* ${d.conferidoPor}\n` +
      `⏱️ *Emissão:* ${d.dateText}\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `_Calculadora Integrada CapriNexus • Balança & Armazém_`;
  };

  const handleCopiarResumo = async () => {
    if (!resultadoAtivo) return;
    const texto = gerarResumoTexto(resultadoAtivo);
    try {
      await navigator.clipboard.writeText(texto);
      notify.success('Resumo do plano copiado para a área de transferência!');
    } catch {
      notify.error('Não foi possível copiar automaticamente.');
    }
  };

  const handleCompartilharWhatsApp = () => {
    if (!resultadoAtivo) return;
    const texto = gerarResumoTexto(resultadoAtivo);
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener,noreferrer');
  };

  const handleLimparFormulario = () => {
    setPedido('');
    setCliente('');
    setPlaca('');
    setObservacoes('');
    setQuantidadeSacas(0);
    setUsarVacuo(false);
    setQuantidadeVacuo(0);
    setResultadoAtivo(null);
    notify.info('Campos limpos para novo cálculo.');
  };

  const handleRestaurarHistorico = (item: CalculoPaletizacaoRecord) => {
    setPedido(item.pedido === 'Não informado' ? '' : item.pedido);
    setCliente(item.cliente === 'Não informado' ? '' : item.cliente);
    setPlaca(item.placa === 'Não informado' ? '' : item.placa);
    setResponsavel(item.responsavel);
    setConferidoPor(item.conferidoPor === 'Não informado' ? '' : item.conferidoPor);
    setObservacoes(item.observacoes === 'Não informado' ? '' : item.observacoes);
    setTipoSaca(item.type);
    setQuantidadeSacas(item.q);
    setUsarVacuo(item.usarVacuo);
    setQuantidadeVacuo(item.vacuumQty);
    setPesoVacuo(item.vacuumUnit);
    setSelectedModelId(item.model?.id || 'padrao');
    setResultadoAtivo(item);
    setPalete3dIndex(0);
    setSubVisao('calculadora');
    notify.success(`Cálculo ${item.code} carregado com sucesso!`);
  };

  // Cálculo de comparação de 30kg vs 60kg para um peso alvo
  const resultadoComparacao = useMemo(() => {
    const kg = Number(compararPesoKg) || 0;
    if (kg <= 0) return null;

    const calcAlternativa = (type: 30 | 60) => {
      const cap = type === 30 ? activeModel.cap30 : activeModel.cap60;
      const bags = Math.ceil(kg / type);
      const pallets = Math.ceil(bags / cap);
      const productWeight = bags * type;
      const gross = productWeight + pallets * activeModel.weight;
      return {
        type,
        bags,
        pallets,
        productWeight,
        palletWeight: pallets * activeModel.weight,
        gross
      };
    };

    const alt30 = calcAlternativa(30);
    const alt60 = calcAlternativa(60);

    const melhor = alt30.pallets <= alt60.pallets ? alt30 : alt60;

    return { alt30, alt60, melhor, pesoAlvo: kg };
  }, [compararPesoKg, activeModel]);

  // Cálculo especializado de estufagem e pesagem para Exportação Marítima
  const containerSpec = ESPECIFICACOES_CONTAINERS[tipoContainer];
  const embalagemSpec = EMBALAGENS_EXPORT_SPECS[tipoEmbalagemExport] || EMBALAGENS_EXPORT_SPECS['juta_60'];
  const vacuoSpec = VACUO_SPECS[tipoVacuoExport] || VACUO_SPECS[12];
  const qtdSacasExportNum = Number(qtdSacasExport) || 0;
  const qtdCaixasVacuoNum = usarVacuoExport ? (Number(qtdCaixasVacuoExport) || 0) : 0;

  const calcExport = useMemo(() => {
    const sacas = qtdSacasExportNum;
    const pesoLiquidoSacasKg = sacas * embalagemSpec.pesoNominalKg;
    const pesoSacasEmbalagemKg = sacas * embalagemSpec.taraEmbalagemKg;

    // Estufagem paletizada
    const sacasPorPalete = embalagemSpec.pesoNominalKg === 60 ? 32 : 64;
    const qtdPaletes = modoEstufagemExport === 'paletizado' ? Math.ceil(sacas / sacasPorPalete) : 0;
    const pesoPaletesKg = qtdPaletes * 25;

    const pesoAcessoriosKg = (temForracaoLiner ? 15 : 0) + (desumidificadorSacas ? 10 : 0);
    const pesoCargaSacasTotalKg = pesoLiquidoSacasKg + pesoSacasEmbalagemKg + pesoPaletesKg + pesoAcessoriosKg;

    // Capacidade Máxima Recomendada de Sacas (sem vácuo)
    let capacidadeMaximaSacas = 360;
    if (tipoContainer === '20_dry') {
      if (embalagemSpec.pesoNominalKg === 60) {
        capacidadeMaximaSacas = modoEstufagemExport === 'paletizado' ? 320 : 360;
      } else {
        capacidadeMaximaSacas = modoEstufagemExport === 'paletizado' ? 640 : 720;
      }
    } else { // 40_dry e 40_hc
      if (embalagemSpec.pesoNominalKg === 60) {
        capacidadeMaximaSacas = modoEstufagemExport === 'paletizado' ? 400 : 440;
      } else {
        capacidadeMaximaSacas = modoEstufagemExport === 'paletizado' ? 800 : 880;
      }
    }

    const sobraEspacoSacas = Math.max(0, capacidadeMaximaSacas - sacas);

    // Vácuo Complementar (Estufagem Mista)
    const pesoLivreBrutoKg = Math.max(0, containerSpec.payloadMaxKg - pesoCargaSacasTotalKg);
    const volumeSacasM3 = (sacas * embalagemSpec.volumeM3) + (qtdPaletes * 0.15);
    const volumeLivreM3 = Math.max(0, (containerSpec.volumeM3 * 0.88) - volumeSacasM3);

    const pesoPorCaixaVacuoKg = vacuoSpec.kgPorCaixa + vacuoSpec.taraCaixaKg;
    const maxCaixasVacuoPorPeso = Math.floor(pesoLivreBrutoKg / pesoPorCaixaVacuoKg);
    const maxCaixasVacuoPorVol = Math.floor(volumeLivreM3 / vacuoSpec.volumeM3);
    const maxCaixasVacuoCabiveis = Math.max(0, Math.min(maxCaixasVacuoPorPeso, maxCaixasVacuoPorVol));

    // Cálculos com as caixas a vácuo realmente inseridas
    const caixasVacuo = qtdCaixasVacuoNum;
    const pesoLiquidoVacuoKg = caixasVacuo * vacuoSpec.kgPorCaixa;
    const pesoBrutoVacuoKg = caixasVacuo * pesoPorCaixaVacuoKg;
    const volumeVacuoM3 = caixasVacuo * vacuoSpec.volumeM3;

    // Totais combinados
    const pesoLiquidoTotalCafeKg = pesoLiquidoSacasKg + pesoLiquidoVacuoKg;
    const pesoCargaTotalKg = pesoCargaSacasTotalKg + pesoBrutoVacuoKg;
    const pesoBrutoComContainerKg = pesoCargaTotalKg + containerSpec.taraKg;

    const percentualPayloadNum = (pesoCargaTotalKg / containerSpec.payloadMaxKg) * 100;
    const percentualLimitePraticoNum = (pesoLiquidoTotalCafeKg / containerSpec.limitePraticoCafeKg) * 100;

    const volumeTotalOcupadoM3 = volumeSacasM3 + volumeVacuoM3;
    const percentualVolume = Math.min(100, Math.round((volumeTotalOcupadoM3 / containerSpec.volumeM3) * 100));

    // Percentuais relativos de ocupação para a barra segmentada
    const percVolSacas = Math.min(100, Math.round((volumeSacasM3 / containerSpec.volumeM3) * 100));
    const percVolVacuo = Math.min(100 - percVolSacas, Math.round((volumeVacuoM3 / containerSpec.volumeM3) * 100));
    const percVolLivre = Math.max(0, 100 - percVolSacas - percVolVacuo);

    let statusSeguranca: 'IDEAL' | 'ATENCAO' | 'SOBREPESO' = 'IDEAL';
    let mensagemStatus = 'Carga balanceada e dentro dos limites operacionais de exportação.';

    if (pesoCargaTotalKg > containerSpec.payloadMaxKg) {
      statusSeguranca = 'SOBREPESO';
      mensagemStatus = `Excesso de peso! Ultrapassa o Payload máximo do contêiner (${containerSpec.payloadMaxKg.toLocaleString('pt-BR')} kg).`;
    } else if (pesoLiquidoTotalCafeKg > containerSpec.limitePraticoCafeKg) {
      statusSeguranca = 'ATENCAO';
      mensagemStatus = `Atenção: Peso líquido (${pesoLiquidoTotalCafeKg.toLocaleString('pt-BR')} kg) excede o limite comum praticado sem autorização portuária expressa.`;
    }

    return {
      sacas,
      pesoLiquidoSacasKg,
      pesoSacasEmbalagemKg,
      qtdPaletes,
      pesoPaletesKg,
      pesoAcessoriosKg,
      capacidadeMaximaSacas,
      sobraEspacoSacas,
      sobraPesoLivreKg: pesoLivreBrutoKg,
      sobraVolumeLivreM3: volumeLivreM3,
      maxCaixasVacuoCabiveis,
      caixasVacuo,
      pesoLiquidoVacuoKg,
      pesoBrutoVacuoKg,
      pesoLiquidoTotalCafeKg,
      pesoCargaTotalKg,
      pesoBrutoComContainerKg,
      percentualPayload: percentualPayloadNum,
      percentualLimitePratico: percentualLimitePraticoNum,
      volumeOcupadoM3: volumeTotalOcupadoM3,
      percentualVolume,
      percVolSacas,
      percVolVacuo,
      percVolLivre,
      statusSeguranca,
      mensagemStatus
    };
  }, [
    qtdSacasExportNum,
    tipoContainer,
    tipoEmbalagemExport,
    modoEstufagemExport,
    temForracaoLiner,
    desumidificadorSacas,
    containerSpec,
    embalagemSpec,
    vacuoSpec,
    usarVacuoExport,
    qtdCaixasVacuoNum
  ]);

  // Cópia e Geração de PDF Oficial Timbrado Capricornio
  const [gerandoPdfExport, setGerandoPdfExport] = useState(false);

  const handleBaixarPdfExportacaoOficial = async () => {
    try {
      setGerandoPdfExport(true);
      const pdfBytes = await generateCapricornioExportacaoPdf({
        containerTipo: containerSpec.nome,
        embalagemTipo: embalagemSpec.nome,
        totalSacas: calcExport.sacas,
        pesoSacasKg: calcExport.pesoLiquidoSacasKg,
        taraContainerKg: containerSpec.taraKg,
        vgmKg: Math.round(calcExport.pesoBrutoComContainerKg),
        pesoMaximoPermitidoKg: containerSpec.maxGrossKg,
        percentualPayload: calcExport.percentualPayload,
        percentualVolume: calcExport.percentualVolume,
        cbmTotal: calcExport.volumeOcupadoM3,
        linerForracao: modoEstufagemExport === 'liner' ? 'Liner Bag Completo para Contêiner Dry' : `Paletizado (${calcExport.qtdPaletes} paletes)`,
        dessecantesRecomendados: 'Polos dessecantes de alta absorção (Cloreto de Cálcio) recomendados para transporte marítimo',
        responsavel: user?.username || 'Operador CapriNexus',
        observacoes: 'Cálculo de estufagem e pesagem VGM gerado no módulo de Exportação.',
        sobraEspacoSacas: calcExport.sobraEspacoSacas,
        vacuoComplementar: (usarVacuoExport && calcExport.caixasVacuo > 0) ? {
          tipoCaixa: vacuoSpec.rotulo,
          qtdCaixas: calcExport.caixasVacuo,
          pesoLiquidoKg: calcExport.pesoLiquidoVacuoKg,
          pesoBrutoKg: calcExport.pesoBrutoVacuoKg
        } : undefined
      });
      const nome = `Exportacao-${sanitizeFileName(containerSpec.nome)}-${calcExport.sacas}sacas.pdf`;
      downloadPdfBlob(pdfBytes, nome);
      notify.success('✓ PDF oficial padrão Capricornio baixado com sucesso!');
    } catch (err: any) {
      console.error('Erro ao gerar PDF de exportação:', err);
      notify.error(`Falha ao gerar PDF oficial: ${err?.message || err}`);
    } finally {
      setGerandoPdfExport(false);
    }
  };

  const handleVisualizarPdfExportacaoOficial = async () => {
    try {
      setGerandoPdfExport(true);
      const pdfBytes = await generateCapricornioExportacaoPdf({
        containerTipo: containerSpec.nome,
        embalagemTipo: embalagemSpec.nome,
        totalSacas: calcExport.sacas,
        pesoSacasKg: calcExport.pesoLiquidoSacasKg,
        taraContainerKg: containerSpec.taraKg,
        vgmKg: Math.round(calcExport.pesoBrutoComContainerKg),
        pesoMaximoPermitidoKg: containerSpec.maxGrossKg,
        percentualPayload: calcExport.percentualPayload,
        percentualVolume: calcExport.percentualVolume,
        cbmTotal: calcExport.volumeOcupadoM3,
        linerForracao: modoEstufagemExport === 'liner' ? 'Liner Bag Completo para Contêiner Dry' : `Paletizado (${calcExport.qtdPaletes} paletes)`,
        dessecantesRecomendados: 'Polos dessecantes de alta absorção (Cloreto de Cálcio) recomendados para transporte marítimo',
        responsavel: user?.username || 'Operador CapriNexus',
        observacoes: 'Cálculo de estufagem e pesagem VGM gerado no módulo de Exportação.',
        sobraEspacoSacas: calcExport.sobraEspacoSacas,
        vacuoComplementar: (usarVacuoExport && calcExport.caixasVacuo > 0) ? {
          tipoCaixa: vacuoSpec.rotulo,
          qtdCaixas: calcExport.caixasVacuo,
          pesoLiquidoKg: calcExport.pesoLiquidoVacuoKg,
          pesoBrutoKg: calcExport.pesoBrutoVacuoKg
        } : undefined
      });
      visualizarOuImprimirPdf(pdfBytes);
      notify.success('✓ Visualizador do PDF oficial Capricornio aberto!');
    } catch (err: any) {
      console.error('Erro ao abrir PDF oficial:', err);
      notify.error(`Falha ao abrir PDF oficial: ${err?.message || err}`);
    } finally {
      setGerandoPdfExport(false);
    }
  };

  const handleBaixarPdfPaletizacaoOficial = async () => {
    if (!resultadoAtivo) return;
    const pesoSacas = resultadoAtivo.q * resultadoAtivo.type;
    const taraPaletes = resultadoAtivo.total * 25;
    try {
      setGerandoPdfExport(true);
      const pdfBytes = await generateCapricornioExportacaoPdf({
        containerTipo: `Paletização - Pedido ${resultadoAtivo.pedido || 'N/A'}`,
        embalagemTipo: `Sacas de ${resultadoAtivo.type} kg ${resultadoAtivo.usarVacuo ? '(com Vácuo)' : ''}`,
        totalSacas: resultadoAtivo.q,
        pesoSacasKg: pesoSacas,
        taraContainerKg: taraPaletes,
        vgmKg: Math.round(pesoSacas + taraPaletes),
        pesoMaximoPermitidoKg: 30000,
        percentualPayload: Math.min(100, (pesoSacas / 27000) * 100),
        percentualVolume: Math.min(100, (resultadoAtivo.total / 20) * 100),
        linerForracao: `Paletes Madeira Homologados (${resultadoAtivo.total} paletes)`,
        dessecantesRecomendados: 'Filme Stretch de alta contenção e cantoneiras de proteção',
        responsavel: resultadoAtivo.responsavel || user?.username || 'Operador CapriNexus',
        observacoes: `Cliente: ${resultadoAtivo.cliente || '-'} | Placa: ${resultadoAtivo.placa || '-'} | Obs: ${resultadoAtivo.observacoes || '-'}`
      });
      const nome = `Paletizacao-${sanitizeFileName(resultadoAtivo.pedido || 'Geral')}.pdf`;
      downloadPdfBlob(pdfBytes, nome);
      notify.success('✓ PDF oficial timbrado da Capricornio baixado com sucesso!');
    } catch (err: any) {
      console.error('Erro ao gerar PDF de paletes:', err);
      notify.error(`Falha ao gerar PDF timbrado: ${err?.message || err}`);
    } finally {
      setGerandoPdfExport(false);
    }
  };

  const handleVisualizarPdfPaletizacaoOficial = async () => {
    if (!resultadoAtivo) return;
    const pesoSacas = resultadoAtivo.q * resultadoAtivo.type;
    const taraPaletes = resultadoAtivo.total * 25;
    try {
      setGerandoPdfExport(true);
      const pdfBytes = await generateCapricornioExportacaoPdf({
        containerTipo: `Paletização - Pedido ${resultadoAtivo.pedido || 'N/A'}`,
        embalagemTipo: `Sacas de ${resultadoAtivo.type} kg ${resultadoAtivo.usarVacuo ? '(com Vácuo)' : ''}`,
        totalSacas: resultadoAtivo.q,
        pesoSacasKg: pesoSacas,
        taraContainerKg: taraPaletes,
        vgmKg: Math.round(pesoSacas + taraPaletes),
        pesoMaximoPermitidoKg: 30000,
        percentualPayload: Math.min(100, (pesoSacas / 27000) * 100),
        percentualVolume: Math.min(100, (resultadoAtivo.total / 20) * 100),
        linerForracao: `Paletes Madeira Homologados (${resultadoAtivo.total} paletes)`,
        dessecantesRecomendados: 'Filme Stretch de alta contenção e cantoneiras de proteção',
        responsavel: resultadoAtivo.responsavel || user?.username || 'Operador CapriNexus',
        observacoes: `Cliente: ${resultadoAtivo.cliente || '-'} | Placa: ${resultadoAtivo.placa || '-'} | Obs: ${resultadoAtivo.observacoes || '-'}`
      });
      visualizarOuImprimirPdf(pdfBytes);
      notify.success('✓ Visualizador do PDF timbrado aberto!');
    } catch (err: any) {
      console.error('Erro ao abrir PDF de paletes:', err);
      notify.error(`Falha ao abrir PDF timbrado: ${err?.message || err}`);
    } finally {
      setGerandoPdfExport(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner de Apresentação da Calculadora */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 border border-indigo-900/40 rounded-3xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-bold uppercase tracking-wider">
              <Box size={14} className="text-indigo-400" />
              Logística & Balança · Planejamento de Cargas
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white">
              Calculadora de <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-300 via-pink-300 to-rose-300">Paletização de Café</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Cálculo técnico imediato de paletes, lastros/camadas, cubagem, altura oficial e peso bruto para expedição e conferência na balança rodoviária.
            </p>
          </div>

          {/* Stats Rápidos Oficiais */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 bg-white/5 border border-white/10 rounded-2xl p-3 shrink-0">
            <div className="text-center p-2 rounded-xl bg-slate-800/50">
              <span className="block text-[11px] font-bold text-slate-300">1,20 × 1,00 m</span>
              <span className="text-[10px] text-slate-400 font-medium">Palete: 25 kg</span>
            </div>
            <div className="text-center p-2 rounded-xl bg-indigo-950/60 border border-indigo-500/20">
              <span className="block text-xs font-black text-indigo-300">40 sacas</span>
              <span className="text-[10px] text-slate-300 font-medium">30 kg (8 lastros)</span>
            </div>
            <div className="text-center p-2 rounded-xl bg-rose-950/60 border border-rose-500/20">
              <span className="block text-xs font-black text-rose-300">10 sacas</span>
              <span className="text-[10px] text-slate-300 font-medium">60 kg (5 lastros)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Sub-navegação Interna da Calculadora */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-2 shadow-xs">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSubVisao('calculadora')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              subVisao === 'calculadora'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Box size={14} />
            <span>Calculadora Paletes</span>
          </button>

          <button
            type="button"
            onClick={() => setSubVisao('exportacao')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              subVisao === 'exportacao'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Container size={14} className={subVisao === 'exportacao' ? 'text-white' : 'text-emerald-500'} />
            <span>Calculadora de Exportação</span>
            <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
              subVisao === 'exportacao'
                ? 'bg-white/20 text-white'
                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
            }`}>
              Contêiner
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSubVisao('comparador')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              subVisao === 'comparador'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Scale size={14} />
            <span>Comparar 30 vs 60 kg</span>
          </button>

          <button
            type="button"
            onClick={() => setSubVisao('modelos')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              subVisao === 'modelos'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal size={14} />
            <span>Modelos de Palete ({modelos.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setSubVisao('historico')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
              subVisao === 'historico'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <History size={14} />
            <span>Histórico ({historico.length})</span>
          </button>
        </div>

        {/* Seletor Ativo de Modelo de Palete */}
        <div className="flex items-center gap-2 pr-1">
          <span className="text-[11px] font-bold text-slate-400">Modelo:</span>
          <select
            value={selectedModelId}
            onChange={e => setSelectedModelId(e.target.value)}
            className="text-xs font-semibold px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-indigo-500"
          >
            {modelos.map(m => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* ========================================================= */}
      {/* VISÃO 1: CALCULADORA PRINCIPAL                            */}
      {/* ========================================================= */}
      {subVisao === 'calculadora' && (
        <div className="space-y-6">
          <form onSubmit={executarCalculo} className="space-y-6">
            {/* SEÇÃO 01: DADOS DA OPERAÇÃO */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-4">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <span className="w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400 text-xs font-black flex items-center justify-center">
                  01
                </span>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Dados da Operação <small className="text-slate-400 font-normal">/ Identificação na Balança</small>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Preenchimento prático para composição do ticket e laudo de expedição.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Contrato / Pedido
                  </label>
                  <input
                    type="text"
                    value={pedido}
                    onChange={e => setPedido(e.target.value)}
                    placeholder="Ex.: CT-24081"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Cliente / Destinatário
                  </label>
                  <input
                    type="text"
                    value={cliente}
                    onChange={e => setCliente(e.target.value)}
                    placeholder="Ex.: Torrefação Paulista"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Placa do Veículo
                  </label>
                  <input
                    type="text"
                    value={placa}
                    onChange={e => setPlaca(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7))}
                    placeholder="Ex.: BRA2E19"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Responsável
                  </label>
                  <input
                    type="text"
                    value={responsavel}
                    onChange={e => setResponsavel(e.target.value)}
                    placeholder="Nome do operador"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Conferido por
                  </label>
                  <input
                    type="text"
                    value={conferidoPor}
                    onChange={e => setConferidoPor(e.target.value)}
                    placeholder="Nome do conferente"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* SEÇÃO 02: CARGA & EMBALAGEM */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-6">
              <div className="flex items-center gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <span className="w-7 h-7 rounded-lg bg-pink-100 dark:bg-pink-950/80 text-pink-600 dark:text-pink-400 text-xs font-black flex items-center justify-center">
                  02
                </span>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Configuração da Carga <small className="text-slate-400 font-normal">/ Tipo de Embalagem & Quantidade</small>
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Defina o tipo de saca e o volume a ser paletizado.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Seleção do Tipo de Saca (30kg ou 60kg) */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Escolha o Padrão da Saca:
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setTipoSaca(30)}
                      className={`p-4 rounded-2xl border text-left transition relative cursor-pointer ${
                        tipoSaca === 30
                          ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/40 ring-2 ring-indigo-500/20'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-lg font-black text-indigo-600 dark:text-indigo-400">30 kg</span>
                        {tipoSaca === 30 && <Check size={16} className="text-indigo-600 dark:text-indigo-400" />}
                      </div>
                      <b className="text-xs text-slate-800 dark:text-slate-200 block">Saca de 30 kg</b>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                        40 sacas · 8 camadas (5 por lastro)
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTipoSaca(60)}
                      className={`p-4 rounded-2xl border text-left transition relative cursor-pointer ${
                        tipoSaca === 60
                          ? 'border-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/40 ring-2 ring-indigo-500/20'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-lg font-black text-rose-600 dark:text-rose-400">60 kg</span>
                        {tipoSaca === 60 && <Check size={16} className="text-rose-600 dark:text-rose-400" />}
                      </div>
                      <b className="text-xs text-slate-800 dark:text-slate-200 block">Saca de 60 kg</b>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 block mt-0.5">
                        10 sacas · 5 camadas (2 por lastro)
                      </span>
                    </button>
                  </div>
                </div>

                {/* Número de Sacas */}
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Número Total de Sacas:
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={quantidadeSacas}
                      onFocus={e => {
                        if (e.target.value === '0') e.target.select();
                      }}
                      onChange={e => {
                        const val = e.target.value;
                        if (val === '') {
                          setQuantidadeSacas('');
                        } else {
                          const parsed = parseInt(val, 10);
                          setQuantidadeSacas(isNaN(parsed) ? 0 : Math.max(0, parsed));
                        }
                      }}
                      placeholder="0"
                      className="w-full text-lg font-black px-4 py-3 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-indigo-500"
                    />
                    <span className="absolute right-4 top-3.5 text-xs font-bold text-slate-400 uppercase">
                      sacas
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Peso de café correspondente: <strong>{((Number(quantidadeSacas) || 0) * tipoSaca).toLocaleString('pt-BR')} kg</strong>
                  </p>
                </div>
              </div>

              {/* OPÇÃO DE CARGA MISTA COM CAIXAS A VÁCUO */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
                <label className="inline-flex items-center gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={usarVacuo}
                    onChange={e => setUsarVacuo(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                  <div>
                    <b className="text-xs text-slate-800 dark:text-slate-200 block">
                      Adicionar Caixas a Vácuo (Carga Mista ou Apenas Vácuo)
                    </b>
                    <span className="text-[11px] text-slate-400 block">
                      Cada caixa a vácuo (23,5 × 23,5 × 41 cm) ocupa uma posição no palete. Permite cálculo exclusivo de vácuo (com 0 sacas) ou carga mista.
                    </span>
                  </div>
                </label>

                {usarVacuo && (
                  <div className="p-4 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-200 dark:border-indigo-900/40 grid grid-cols-1 sm:grid-cols-2 gap-4 animate-fadeIn">
                    <div>
                      <label className="block text-xs font-bold text-indigo-900 dark:text-indigo-200 mb-1.5">
                        Peso da Caixa a Vácuo:
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setPesoVacuo(10)}
                          className={`p-2.5 rounded-xl border text-center text-xs font-bold transition cursor-pointer ${
                            pesoVacuo === 10
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          10 kg <small className="font-normal opacity-80">(Deitada)</small>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPesoVacuo(12)}
                          className={`p-2.5 rounded-xl border text-center text-xs font-bold transition cursor-pointer ${
                            pesoVacuo === 12
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          12 kg <small className="font-normal opacity-80">(Deitada)</small>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-indigo-900 dark:text-indigo-200 mb-1.5">
                        Quantidade de Caixas a Vácuo:
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        value={quantidadeVacuo}
                        onFocus={e => {
                          if (e.target.value === '0') e.target.select();
                        }}
                        onChange={e => {
                          const val = e.target.value;
                          if (val === '') {
                            setQuantidadeVacuo('');
                          } else {
                            const parsed = parseInt(val, 10);
                            setQuantidadeVacuo(isNaN(parsed) ? 0 : Math.max(0, parsed));
                          }
                        }}
                        placeholder="0"
                        className="w-full px-3 py-2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-800 text-xs font-bold"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Botões de Ação do Cálculo */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleLimparFormulario}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 text-xs font-bold transition cursor-pointer"
                >
                  Limpar Campos
                </button>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-lg shadow-indigo-600/20 transition cursor-pointer active:scale-95"
                >
                  <span>Calcular Paletes</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </form>

          {/* ========================================================= */}
          {/* RESULTADO DETALHADO DO CÁLCULO                            */}
          {/* ========================================================= */}
          {resultadoAtivo && (
            <div id="resultado-paletizacao" className="space-y-6 pt-2 animate-fadeIn">
              {/* Header do Resultado & Ações de Exportação */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                      Plano Concluído
                    </span>
                    <span className="text-xs font-mono text-slate-400">
                      Cód: <strong>{resultadoAtivo.code}</strong>
                    </span>
                  </div>
                  <h3 className="text-xl font-black text-slate-900 dark:text-white mt-1">
                    Plano Técnico de Paletização
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {resultadoAtivo.dateText} · Gerado por <strong>{resultadoAtivo.generatedBy}</strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopiarResumo}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
                    title="Copiar texto formatado"
                  >
                    <Copy size={14} />
                    <span>Copiar Resumo</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCompartilharWhatsApp}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition cursor-pointer shadow-xs"
                    title="Enviar dados direto pelo WhatsApp"
                  >
                    <Share2 size={14} />
                    <span>WhatsApp</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleBaixarPdfPaletizacaoOficial}
                    disabled={gerandoPdfExport}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition cursor-pointer shadow-xs disabled:opacity-50"
                    title="Baixar PDF Oficial Timbrado padrão Capricornio"
                  >
                    <Download size={14} />
                    <span>PDF Oficial</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleVisualizarPdfPaletizacaoOficial}
                    disabled={gerandoPdfExport}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer shadow-xs disabled:opacity-50"
                    title="Visualizar e Imprimir laudo com papel timbrado oficial"
                  >
                    <Printer size={14} />
                    <span>Imprimir Timbrado</span>
                  </button>
                </div>
              </div>

              {/* Informações da Operação */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 text-xs">
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Contrato</span>
                  <strong className="text-slate-900 dark:text-white">{resultadoAtivo.pedido}</strong>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Cliente</span>
                  <strong className="text-slate-900 dark:text-white truncate block">{resultadoAtivo.cliente}</strong>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Veículo</span>
                  <strong className="text-slate-900 dark:text-white font-mono">{resultadoAtivo.placa}</strong>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Responsável</span>
                  <strong className="text-slate-900 dark:text-white">{resultadoAtivo.responsavel}</strong>
                </div>
                <div>
                  <span className="block text-[10px] uppercase font-bold text-slate-400">Conferido por</span>
                  <strong className="text-slate-900 dark:text-white">{resultadoAtivo.conferidoPor}</strong>
                </div>
              </div>

              {/* Grid com 5 Cards de Métricas Principais */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                <div className="p-5 rounded-2xl bg-indigo-600 text-white shadow-md space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-200 block">
                    Total Necessário
                  </span>
                  <span className="text-3xl font-black block leading-none">
                    {resultadoAtivo.total}
                  </span>
                  <span className="text-xs font-medium text-indigo-100 block">
                    {resultadoAtivo.total === 1 ? 'palete' : 'paletes'}
                  </span>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                    Paletes Completos
                  </span>
                  <span className="text-2xl font-black text-slate-900 dark:text-white block leading-none">
                    {resultadoAtivo.full}
                  </span>
                  <span className="text-xs text-slate-500 block">
                    {resultadoAtivo.q === 0 ? `${resultadoAtivo.cap} caixas cada` : `${resultadoAtivo.cap} sacas cada`}
                  </span>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                    Último Palete
                  </span>
                  <span className="text-2xl font-black text-slate-900 dark:text-white block leading-none">
                    {resultadoAtivo.last}
                  </span>
                  <span className="text-xs text-slate-500 block">
                    {resultadoAtivo.lastSacks === 0 && resultadoAtivo.lastVacuum > 0
                      ? `${resultadoAtivo.lastVacuum} caixas a vácuo`
                      : resultadoAtivo.vacuumQty
                      ? `${resultadoAtivo.lastSacks} sacas + ${resultadoAtivo.lastVacuum} vácuo`
                      : `sacas de ${resultadoAtivo.type} kg`}
                  </span>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                    {resultadoAtivo.q === 0 ? 'Peso do Vácuo' : 'Peso das Sacas'}
                  </span>
                  <span className="text-2xl font-black text-slate-900 dark:text-white block leading-none">
                    {resultadoAtivo.q === 0
                      ? resultadoAtivo.vacuumWeight.toLocaleString('pt-BR')
                      : resultadoAtivo.sacksWeight.toLocaleString('pt-BR')}
                  </span>
                  <span className="text-xs text-slate-500 block">
                    {resultadoAtivo.q === 0 ? 'kg em caixas a vácuo' : 'kg de café'}
                  </span>
                </div>

                <div className="p-5 rounded-2xl bg-slate-900 text-white dark:bg-slate-800 shadow-xs space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-rose-300 block">
                    Peso Bruto Total
                  </span>
                  <span className="text-2xl font-black text-rose-400 block leading-none">
                    {resultadoAtivo.grossWeight.toLocaleString('pt-BR')}
                  </span>
                  <span className="text-xs text-slate-300 block">
                    kg · {(resultadoAtivo.grossWeight / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 3 })} toneladas
                  </span>
                </div>
              </div>

              {/* Equação de Peso Balança */}
              <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                {resultadoAtivo.sacksWeight > 0 && (
                  <>
                    <span>Sacas: <strong className="text-slate-900 dark:text-white">{resultadoAtivo.sacksWeight.toLocaleString('pt-BR')} kg</strong></span>
                    {resultadoAtivo.vacuumQty > 0 && <span className="text-slate-400">+</span>}
                  </>
                )}
                {resultadoAtivo.vacuumQty > 0 && (
                  <>
                    <span>Vácuo: <strong className="text-slate-900 dark:text-white">{resultadoAtivo.vacuumWeight.toLocaleString('pt-BR')} kg</strong></span>
                  </>
                )}
                <span className="text-slate-400">+</span>
                <span>{resultadoAtivo.total} paletes ({resultadoAtivo.model.weight} kg cada): <strong className="text-slate-900 dark:text-white">{resultadoAtivo.palletWeight.toLocaleString('pt-BR')} kg</strong></span>
                <span className="text-slate-400">=</span>
                <span className="text-indigo-600 dark:text-indigo-400 font-black">
                  Peso Bruto Total: {resultadoAtivo.grossWeight.toLocaleString('pt-BR')} kg
                </span>
              </div>

              {/* Aviso Operacional de Ocupação do Último Palete */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${resultadoAtivo.rem ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                    <strong className="text-xs text-slate-800 dark:text-slate-200">
                      {resultadoAtivo.rem ? 'Palete Incompleto na Operação' : 'Carga 100% Completa (Sem Sobra)'}
                    </strong>
                  </div>
                  <p className="text-xs text-slate-500">
                    O último palete contém <strong>{resultadoAtivo.last} de {resultadoAtivo.cap} posições</strong> ocupadas ({Math.round((resultadoAtivo.last / resultadoAtivo.cap) * 100)}%).
                    {resultadoAtivo.rem > 0 && ` Há ${resultadoAtivo.cap - resultadoAtivo.last} posições vagas.`}
                  </p>
                </div>

                <div className="w-full sm:w-48 space-y-1">
                  <div className="w-full bg-slate-200 dark:bg-slate-700 h-2.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        resultadoAtivo.rem ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.round((resultadoAtivo.last / resultadoAtivo.cap) * 100)}%` }}
                    />
                  </div>
                  <span className="text-[10px] text-slate-400 block text-right font-bold">
                    {Math.round((resultadoAtivo.last / resultadoAtivo.cap) * 100)}% de ocupação
                  </span>
                </div>
              </div>

              {/* DIAGRAMA VISUAL TÉCNICO DO PALETE (Visualizador 3D Realista + Esquema Gráfico 2D) */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <Layers size={18} className="text-indigo-600" />
                      Esquema Técnico de Empilhamento
                    </h4>
                    <p className="text-xs text-slate-500">
                      Estrutura de camadas (lastros) acomodadas sobre o estrado de madeira de verdade.
                    </p>
                  </div>

                  {/* Alternador 3D Realista vs 2D Tradicional */}
                  <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setModoVisualizacaoPalete('3d')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-black transition flex items-center gap-1.5 cursor-pointer ${
                        modoVisualizacaoPalete === '3d'
                          ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Box size={14} />
                      <span>Visualizador 3D Real</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setModoVisualizacaoPalete('2d')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                        modoVisualizacaoPalete === '2d'
                          ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <Layers size={14} />
                      <span>Esquema Gráfico 2D</span>
                    </button>
                  </div>
                </div>

                {modoVisualizacaoPalete === '3d' && paleteAtivo ? (
                  <div className="space-y-4">
                    {/* SELETOR E NAVEGADOR DE PALETES 3D (PADRÃO 2D COM PALETES IGUAIS xN + MODO DETALHADO) */}
                    <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 rounded-2xl p-4 space-y-3">
                      {/* Cabeçalho do Seletor */}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Palete Exibido no 3D:
                          </span>
                          <span className="text-xs font-black text-slate-900 dark:text-white">
                            {paleteAtivo.isCompleto && resultadoAtivo.full > 1 && modoSelecaoPalete3d === 'resumido'
                              ? `Palete Completo Representativo (× ${resultadoAtivo.full} iguais)`
                              : `Palete ${paleteAtivo.numero} de ${resultadoAtivo.total}`}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                            paleteAtivo.isCompleto
                              ? 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-400'
                              : 'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-400'
                          }`}>
                            {paleteAtivo.isCompleto
                              ? (resultadoAtivo.full > 1 ? `× ${resultadoAtivo.full} iguais • 100% cheio` : '100% Cheio')
                              : `Incompleto (${paleteAtivo.capacidade - paleteAtivo.volumes} vagas)`}
                          </span>
                        </div>

                        {/* Botão de Alternar Modo Resumido (Padrão 2D) vs Todos os Paletes */}
                        {resultadoAtivo.total > 1 && (
                          <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 dark:bg-slate-700/60 rounded-xl">
                            <button
                              type="button"
                              onClick={() => {
                                setModoSelecaoPalete3d('resumido');
                                if (!paleteAtivo.isCompleto && resultadoAtivo.full > 0) {
                                  // Mantém ou vai para o primeiro se quiser
                                }
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition cursor-pointer ${
                                modoSelecaoPalete3d === 'resumido'
                                  ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              Resumo da Carga {resultadoAtivo.full > 1 ? `(× ${resultadoAtivo.full} iguais)` : ''}
                            </button>
                            <button
                              type="button"
                              onClick={() => setModoSelecaoPalete3d('todos')}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition cursor-pointer ${
                                modoSelecaoPalete3d === 'todos'
                                  ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                              }`}
                            >
                              Todos os {resultadoAtivo.total} Paletes
                            </button>
                          </div>
                        )}
                      </div>

                      {/* MODO 1: SELEÇÃO RESUMIDA (IGUAL AO 2D - PALETE PADRÃO xN IGUAIS + ÚLTIMO PALETE) */}
                      {modoSelecaoPalete3d === 'resumido' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                          {/* Card do Palete Completo Representativo */}
                          {resultadoAtivo.full > 0 && (
                            <button
                              type="button"
                              onClick={() => setPalete3dIndex(0)}
                              className={`text-left p-3.5 rounded-2xl border transition cursor-pointer flex flex-col justify-between gap-2 relative ${
                                paleteAtivo.isCompleto
                                  ? 'bg-indigo-50/70 dark:bg-indigo-950/30 border-indigo-400 dark:border-indigo-600 shadow-sm ring-1 ring-indigo-400/30'
                                  : 'bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs ${
                                    paleteAtivo.isCompleto ? 'bg-indigo-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                                  }`}>
                                    📦
                                  </div>
                                  <div>
                                    <h6 className="text-xs font-black text-slate-900 dark:text-white">
                                      Palete Completo Representativo
                                    </h6>
                                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                      100% de ocupação física
                                    </span>
                                  </div>
                                </div>
                                {resultadoAtivo.full > 1 ? (
                                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-600 text-white text-xs font-black shadow-xs">
                                    × {resultadoAtivo.full} iguais
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 text-[10px] font-black">
                                    1 Palete Cheio
                                  </span>
                                )}
                              </div>

                              <div className="grid grid-cols-4 gap-1 text-[11px] pt-1 border-t border-slate-200/80 dark:border-slate-800/80 text-slate-600 dark:text-slate-300">
                                <div>
                                  <b className="block text-slate-900 dark:text-white">{resultadoAtivo.cap}</b>
                                  <span className="text-[9px] text-slate-400">volumes</span>
                                </div>
                                <div>
                                  <b className="block text-slate-900 dark:text-white">{resultadoAtivo.type === 30 ? 8 : 5}</b>
                                  <span className="text-[9px] text-slate-400">camadas</span>
                                </div>
                                <div>
                                  <b className="block text-slate-900 dark:text-white">{(resultadoAtivo.type === 30 ? resultadoAtivo.model.height30 : resultadoAtivo.model.height60).toFixed(2).replace('.', ',')} m</b>
                                  <span className="text-[9px] text-slate-400">altura</span>
                                </div>
                                <div>
                                  <b className="block text-slate-900 dark:text-white">{((resultadoAtivo.cap * resultadoAtivo.type) + resultadoAtivo.model.weight).toLocaleString('pt-BR')} kg</b>
                                  <span className="text-[9px] text-slate-400">bruto cada</span>
                                </div>
                              </div>
                            </button>
                          )}

                          {/* Card do Último Palete (Incompleto) */}
                          {(resultadoAtivo.rem > 0 || resultadoAtivo.full === 0) && (
                            <button
                              type="button"
                              onClick={() => setPalete3dIndex(listaPaletes.length - 1)}
                              className={`text-left p-3.5 rounded-2xl border transition cursor-pointer flex flex-col justify-between gap-2 relative ${
                                !paleteAtivo.isCompleto
                                  ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-400 dark:border-amber-600 shadow-sm ring-1 ring-amber-400/30'
                                  : 'bg-white dark:bg-slate-900/60 border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <div className={`w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs ${
                                    !paleteAtivo.isCompleto ? 'bg-amber-600 text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                                  }`}>
                                    ⚠️
                                  </div>
                                  <div>
                                    <h6 className="text-xs font-black text-slate-900 dark:text-white">
                                      Último Palete (#{resultadoAtivo.total})
                                    </h6>
                                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                                      {resultadoAtivo.cap - resultadoAtivo.last} vagas livres no topo
                                    </span>
                                  </div>
                                </div>
                                <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-white text-xs font-black shadow-xs">
                                  {resultadoAtivo.last} volumes ({Math.round((resultadoAtivo.last / resultadoAtivo.cap) * 100)}%)
                                </span>
                              </div>

                              <div className="grid grid-cols-4 gap-1 text-[11px] pt-1 border-t border-slate-200/80 dark:border-slate-800/80 text-slate-600 dark:text-slate-300">
                                <div>
                                  <b className="block text-slate-900 dark:text-white">{resultadoAtivo.last}</b>
                                  <span className="text-[9px] text-slate-400">volumes</span>
                                </div>
                                <div>
                                  <b className="block text-slate-900 dark:text-white">{resultadoAtivo.layers}</b>
                                  <span className="text-[9px] text-slate-400">camadas</span>
                                </div>
                                <div>
                                  <b className="block text-slate-900 dark:text-white">{(resultadoAtivo.h / 100).toFixed(2).replace('.', ',')} m</b>
                                  <span className="text-[9px] text-slate-400">altura</span>
                                </div>
                                <div>
                                  <b className="block text-slate-900 dark:text-white">{((resultadoAtivo.lastSacks * resultadoAtivo.type + resultadoAtivo.lastVacuum * resultadoAtivo.vacuumUnit) + resultadoAtivo.model.weight).toLocaleString('pt-BR')} kg</b>
                                  <span className="text-[9px] text-slate-400">bruto</span>
                                </div>
                              </div>
                            </button>
                          )}
                        </div>
                      )}

                      {/* MODO 2: NAVEGAÇÃO COMPLETA DE TODOS OS PALETES INDIVIDUAIS */}
                      {modoSelecaoPalete3d === 'todos' && (
                        <div className="space-y-3 pt-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-500">
                              Navegue por cada palete numerado da operação (1 a {listaPaletes.length}):
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPalete3dIndex(prev => Math.max(0, prev - 1))}
                                disabled={palete3dIndex === 0}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed text-xs font-bold transition cursor-pointer"
                                title="Ver Palete Anterior"
                              >
                                <ChevronLeft size={16} />
                                <span>Anterior</span>
                              </button>
                              <span className="text-xs font-mono font-bold text-slate-400 px-1">
                                {palete3dIndex + 1} / {listaPaletes.length}
                              </span>
                              <button
                                type="button"
                                onClick={() => setPalete3dIndex(prev => Math.min(listaPaletes.length - 1, prev + 1))}
                                disabled={palete3dIndex === listaPaletes.length - 1}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed text-xs font-bold transition cursor-pointer"
                                title="Ver Próximo Palete"
                              >
                                <span>Próximo</span>
                                <ChevronRight size={16} />
                              </button>
                            </div>
                          </div>

                          {/* Carrossel de Pílulas com Todos os Paletes */}
                          <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1">
                            {listaPaletes.map((pal, idx) => {
                              const isSelecionado = palete3dIndex === idx;
                              return (
                                <button
                                  key={pal.numero}
                                  type="button"
                                  onClick={() => setPalete3dIndex(idx)}
                                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shrink-0 border cursor-pointer ${
                                    isSelecionado
                                      ? pal.isCompleto
                                        ? 'bg-indigo-600 text-white border-indigo-500 shadow-md shadow-indigo-600/30'
                                        : 'bg-amber-600 text-white border-amber-500 shadow-md shadow-amber-600/30'
                                      : 'bg-white dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
                                  }`}
                                >
                                  <span>Palete {pal.numero}</span>
                                  <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono ${
                                    isSelecionado
                                      ? 'bg-black/25 text-white'
                                      : pal.isCompleto
                                      ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                                      : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400'
                                  }`}>
                                    {pal.volumes} vol ({pal.porcentagem}%)
                                  </span>
                                  {!pal.isCompleto && (
                                    <span className="text-[10px]" title="Palete Parcial / Incompleto">⚠️</span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Visualizador 3D Interativo do Palete Ativo */}
                    <PaleteVisualizador3D
                      tipo={paleteAtivo.tipo}
                      isVacuo={paleteAtivo.isVacuo}
                      totalVolumes={paleteAtivo.volumes}
                      capacidadePalete={paleteAtivo.capacidade}
                      camadas={paleteAtivo.camadas}
                      alturaMetros={paleteAtivo.alturaMetros}
                      pesoTotalKg={paleteAtivo.pesoTotalKg}
                      palletWidth={resultadoAtivo.model.width}
                      palletLength={resultadoAtivo.model.length}
                      palletHeight={resultadoAtivo.model.palletHeight}
                      palletWeight={resultadoAtivo.model.weight}
                      titulo={paleteAtivo.titulo}
                      badgeStatus={paleteAtivo.badgeStatus}
                      qtdSacas={paleteAtivo.qtdSacas}
                      qtdVacuo={paleteAtivo.qtdVacuo}
                      multiplicador={paleteAtivo.isCompleto ? resultadoAtivo.full : 1}
                    />

                    {/* Cards Técnicos de Especificação do Palete Selecionado (Idênticos ao Modo 2D) */}
                    <div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700/60">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Especificações do Palete Exibido {paleteAtivo.isCompleto && resultadoAtivo.full > 1 ? `(Representando os ${resultadoAtivo.full} Paletes Iguais)` : `#${paleteAtivo.numero}`}
                          </span>
                        </div>
                        {paleteAtivo.isCompleto && resultadoAtivo.full > 1 && (
                          <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 text-xs font-black">
                            × {resultadoAtivo.full} iguais na carga
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                          <b className="block text-base font-black text-slate-800 dark:text-slate-200">{paleteAtivo.volumes}</b>
                          <span className="text-[10px] uppercase font-bold text-slate-400">
                            {paleteAtivo.isCompleto ? (resultadoAtivo.q === 0 ? 'caixas' : 'sacas') : 'volumes'}
                          </span>
                          <span className="block text-[10px] text-slate-400 font-medium">
                            {paleteAtivo.isCompleto ? '100% capacidade' : `${paleteAtivo.capacidade - paleteAtivo.volumes} vagas livres`}
                          </span>
                        </div>

                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                          <b className="block text-base font-black text-slate-800 dark:text-slate-200">{paleteAtivo.camadas}</b>
                          <span className="text-[10px] uppercase font-bold text-slate-400">camadas (lastros)</span>
                          <span className="block text-[10px] text-indigo-600 dark:text-indigo-400 font-bold">
                            {paleteAtivo.alturaMetros.toFixed(2).replace('.', ',')} m altura
                          </span>
                        </div>

                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                          <b className="block text-base font-black text-slate-800 dark:text-slate-200">
                            {(paleteAtivo.pesoSacasKg + paleteAtivo.pesoVacuoKg).toLocaleString('pt-BR')} kg
                          </b>
                          <span className="text-[10px] uppercase font-bold text-slate-400">peso produtos</span>
                          <span className="block text-[10px] text-slate-400 font-medium">
                            {paleteAtivo.qtdSacas > 0 ? `${paleteAtivo.qtdSacas} sacas` : ''}
                            {paleteAtivo.qtdVacuo > 0 ? ` + ${paleteAtivo.qtdVacuo} vácuo` : ''}
                          </span>
                        </div>

                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
                          <b className="block text-base font-black text-slate-800 dark:text-slate-200">
                            {paleteAtivo.pesoTotalKg.toLocaleString('pt-BR')} kg
                          </b>
                          <span className="text-[10px] uppercase font-bold text-slate-400">peso bruto</span>
                          <span className="block text-[10px] text-slate-400 font-medium">
                            com estrado ({resultadoAtivo.model.weight} kg)
                          </span>
                        </div>
                      </div>

                      {paleteAtivo.isCompleto && resultadoAtivo.full > 1 && (
                        <div className="bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/60 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-indigo-900 dark:text-indigo-200">
                          <div className="flex items-center gap-2">
                            <span className="text-base">📦</span>
                            <span>
                              <strong>Carga Multi-Paletes:</strong> Este modelo representa <strong>{resultadoAtivo.full} paletes idênticos</strong> de {paleteAtivo.volumes} volumes cada, totalizando <strong>{(paleteAtivo.volumes * resultadoAtivo.full).toLocaleString('pt-BR')} volumes</strong> e <strong>{(paleteAtivo.pesoTotalKg * resultadoAtivo.full).toLocaleString('pt-BR')} kg brutos</strong> na carga.
                            </span>
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-black text-[11px] whitespace-nowrap shadow-xs self-start sm:self-auto">
                            × {resultadoAtivo.full} iguais
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  /* Modo 2D Tradicional com esquema de camadas */
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Card do Palete Completo (se houver) */}
                    {resultadoAtivo.full > 0 && (
                      <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-5 bg-slate-50/50 dark:bg-slate-800/20 space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
                          <div>
                            <span className="text-[10px] font-bold text-slate-400 uppercase">Esquema Técnico</span>
                            <h5 className="text-xs font-black text-slate-800 dark:text-slate-200">
                              Palete Completo Representativo
                            </h5>
                          </div>
                          {resultadoAtivo.full > 1 && (
                            <span className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300 text-xs font-black">
                              × {resultadoAtivo.full} iguais
                            </span>
                          )}
                        </div>

                        {/* Stack de Camadas */}
                        <div className="flex items-end justify-center gap-4 py-4 min-h-[190px]">
                          {/* Régua de Altura */}
                          <div className="flex flex-col justify-between h-[150px] border-r-2 border-dashed border-indigo-400 pr-2 text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
                            <span>{(resultadoAtivo.type === 30 ? resultadoAtivo.model.height30 : resultadoAtivo.model.height60).toFixed(2).replace('.', ',')} m</span>
                            <span className="text-slate-400">0 m</span>
                          </div>

                          {/* Palete e Camadas */}
                          <div className="w-56 space-y-1">
                            {Array.from({ length: resultadoAtivo.type === 30 ? 8 : 5 }).map((_, idx) => (
                              <div
                                key={idx}
                                className={`h-4 rounded-md flex items-center justify-around px-1 text-[9px] font-bold text-white shadow-xs ${
                                  resultadoAtivo.type === 30 ? 'bg-indigo-600' : 'bg-rose-600'
                                }`}
                              >
                                {Array.from({ length: resultadoAtivo.type === 30 ? 5 : 2 }).map((__, bIdx) => (
                                  <span key={bIdx} className="bg-white/20 px-1.5 rounded">
                                    {resultadoAtivo.type}kg
                                  </span>
                                ))}
                              </div>
                            ))}

                            {/* Estrado de Madeira */}
                            <div className="pt-1">
                              <div className="h-2 bg-amber-800 rounded-sm"></div>
                              <div className="flex justify-between px-2 pt-0.5">
                                <span className="w-3 h-2 bg-amber-900 rounded-xs"></span>
                                <span className="w-3 h-2 bg-amber-900 rounded-xs"></span>
                                <span className="w-3 h-2 bg-amber-900 rounded-xs"></span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-4 gap-2 text-center text-[11px] pt-2 border-t border-slate-200 dark:border-slate-800">
                          <div>
                            <b className="block text-slate-800 dark:text-slate-200">{resultadoAtivo.cap}</b>
                            <span className="text-[10px] text-slate-400">sacas</span>
                          </div>
                          <div>
                            <b className="block text-slate-800 dark:text-slate-200">{resultadoAtivo.type === 30 ? 8 : 5}</b>
                            <span className="text-[10px] text-slate-400">camadas</span>
                          </div>
                          <div>
                            <b className="block text-slate-800 dark:text-slate-200">{(resultadoAtivo.cap * resultadoAtivo.type).toLocaleString('pt-BR')} kg</b>
                            <span className="text-[10px] text-slate-400">sacas</span>
                          </div>
                          <div>
                            <b className="block text-slate-800 dark:text-slate-200">{((resultadoAtivo.cap * resultadoAtivo.type) + resultadoAtivo.model.weight).toLocaleString('pt-BR')} kg</b>
                            <span className="text-[10px] text-slate-400">bruto</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Card do Último Palete (se houver resto ou se for apenas 1 palete) */}
                    {(resultadoAtivo.rem > 0 || resultadoAtivo.full === 0) && (
                      <div className="border border-amber-300 dark:border-amber-900/40 rounded-2xl p-5 bg-amber-50/20 dark:bg-amber-950/10 space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-amber-200 dark:border-amber-900/30">
                          <div>
                            <span className="text-[10px] font-bold text-amber-500 uppercase">Esquema Técnico</span>
                            <h5 className="text-xs font-black text-slate-800 dark:text-slate-200">
                              Último Palete ({resultadoAtivo.last} volumes)
                            </h5>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 text-xs font-black">
                            Incompleto
                          </span>
                        </div>

                        {/* Stack do Último Palete */}
                        <div className="flex items-end justify-center gap-4 py-4 min-h-[190px]">
                          {/* Régua de Altura */}
                          <div className="flex flex-col justify-between h-[150px] border-r-2 border-dashed border-amber-400 pr-2 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                            <span>{(resultadoAtivo.h / 100).toFixed(2).replace('.', ',')} m</span>
                            <span className="text-slate-400">0 m</span>
                          </div>

                          {/* Palete e Camadas com sobra */}
                          <div className="w-56 space-y-1">
                            {Array.from({ length: resultadoAtivo.layers }).map((_, idx) => {
                              const isTop = idx === 0; // Topo
                              return (
                                <div
                                  key={idx}
                                  className={`h-4 rounded-md flex items-center justify-around px-1 text-[9px] font-bold text-white shadow-xs ${
                                    isTop ? 'bg-amber-600' : (resultadoAtivo.type === 30 ? 'bg-indigo-600' : 'bg-rose-600')
                                  }`}
                                >
                                  {isTop ? (
                                    <span className="bg-white/20 px-1.5 rounded">
                                      {resultadoAtivo.lastLayer} de {resultadoAtivo.per} volumes
                                    </span>
                                  ) : (
                                    Array.from({ length: resultadoAtivo.per }).map((__, bIdx) => (
                                      <span key={bIdx} className="bg-white/20 px-1.5 rounded">
                                        {resultadoAtivo.type}kg
                                      </span>
                                    ))
                                  )}
                                </div>
                              );
                            })}

                            {/* Estrado de Madeira */}
                            <div className="pt-1">
                              <div className="h-2 bg-amber-800 rounded-sm"></div>
                              <div className="flex justify-between px-2 pt-0.5">
                                <span className="w-3 h-2 bg-amber-900 rounded-xs"></span>
                                <span className="w-3 h-2 bg-amber-900 rounded-xs"></span>
                                <span className="w-3 h-2 bg-amber-900 rounded-xs"></span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-4 gap-2 text-center text-[11px] pt-2 border-t border-amber-200 dark:border-amber-900/30">
                          <div>
                            <b className="block text-slate-800 dark:text-slate-200">{resultadoAtivo.last}</b>
                            <span className="text-[10px] text-slate-400">volumes</span>
                          </div>
                          <div>
                            <b className="block text-slate-800 dark:text-slate-200">{resultadoAtivo.layers}</b>
                            <span className="text-[10px] text-slate-400">camadas</span>
                          </div>
                          <div>
                            <b className="block text-slate-800 dark:text-slate-200">{(resultadoAtivo.lastSacks * resultadoAtivo.type + resultadoAtivo.lastVacuum * resultadoAtivo.vacuumUnit).toLocaleString('pt-BR')} kg</b>
                            <span className="text-[10px] text-slate-400">produtos</span>
                          </div>
                          <div>
                            <b className="block text-slate-800 dark:text-slate-200">{(resultadoAtivo.lastSacks * resultadoAtivo.type + resultadoAtivo.lastVacuum * resultadoAtivo.vacuumUnit + resultadoAtivo.model.weight).toLocaleString('pt-BR')} kg</b>
                            <span className="text-[10px] text-slate-400">bruto</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* VISÃO: CALCULADORA DE EXPORTAÇÃO (CONTÊINER & SACARIA)    */}
      {/* ========================================================= */}
      {/* ========================================================= */}
      {/* VISÃO: CALCULADORA DE EXPORTAÇÃO (DESIGN LIMPO & INTUITIVO)*/}
      {/* ========================================================= */}
      {subVisao === 'exportacao' && (
        <div className="space-y-5">
          {/* Cabeçalho Compacto & Direto */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-emerald-950 via-slate-900 to-slate-900 border border-emerald-900/50 rounded-2xl p-4 text-white shadow-md">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shrink-0">
                <Container size={22} />
              </div>
              <div>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  Calculadora de Exportação
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Estufagem & Pesagem
                  </span>
                </h3>
                <p className="text-xs text-slate-300">
                  Selecione o contêiner e o tipo de saca para calcular peso líquido, bruto e VGM de porto em tempo real.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setTipoContainer('20_dry');
                setTipoSacaExport(60);
                setQtdSacasExport(320);
                setModoEstufagemExport('liner');
                notify.info('Padrão 20\' Dry com 320 sacas de 60kg restaurado.');
              }}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-300 hover:text-white text-xs font-bold transition flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
            >
              <RefreshCw size={13} />
              <span>Restaurar Padrão</span>
            </button>
          </div>

          {/* Grid Principal: Lado Esquerdo (Configuração) | Lado Direito (Resultado Imediato) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* ===================================================== */}
            {/* COLUNA ESQUERDA: CONFIGURAÇÃO EM 3 PASSOS SIMPLES    */}
            {/* ===================================================== */}
            <div className="lg:col-span-7 space-y-4">
              
              {/* PASSO 1: CONTÊINER */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 text-[11px] font-black flex items-center justify-center">
                      1
                    </span>
                    Tipo de Contêiner
                  </span>
                  <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    {containerSpec.nome}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setTipoContainer('20_dry')}
                    className={`p-3 rounded-xl border text-center transition cursor-pointer relative ${
                      tipoContainer === '20_dry'
                        ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20 font-black'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                    }`}
                  >
                    <span className="block text-sm font-black">20' Dry</span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Padrão Oficial (Santos)
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTipoContainer('40_dry')}
                    className={`p-3 rounded-xl border text-center transition cursor-pointer relative ${
                      tipoContainer === '40_dry'
                        ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20 font-black'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                    }`}
                  >
                    <span className="block text-sm font-black">40' Dry</span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Carga Seca Longo
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTipoContainer('40_hc')}
                    className={`p-3 rounded-xl border text-center transition cursor-pointer relative ${
                      tipoContainer === '40_hc'
                        ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20 font-black'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                    }`}
                  >
                    <span className="block text-sm font-black">40' HC</span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      High Cube (2,69m)
                    </span>
                  </button>
                </div>
              </div>

              {/* PASSO 2: TIPO DE EMBALAGEM & PAPERS (60KG E 30KG) */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
                {/* Cabeçalho do Passo 2 com Badge do Item Selecionado */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800/80">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-teal-100 dark:bg-teal-950 text-teal-600 dark:text-teal-400 text-[11px] font-black flex items-center justify-center">
                      2
                    </span>
                    <span className="text-xs font-black text-slate-900 dark:text-white">
                      Tipo de Embalagem & Papers
                    </span>
                  </div>

                  {/* Badge Ativo */}
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800/60 text-[11px]">
                    <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse"></span>
                    <span className="font-bold text-teal-800 dark:text-teal-200">
                      {embalagemSpec.nome}
                    </span>
                    <span className="text-slate-400 dark:text-slate-500">•</span>
                    <span className="text-slate-600 dark:text-slate-300 font-mono">
                      Tara {embalagemSpec.taraEmbalagemKg.toFixed(2).replace('.', ',')} kg
                    </span>
                  </div>
                </div>

                {/* Filtro / Segmented Control por Peso */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    Selecione por peso padrão ou explore todas:
                  </span>
                  <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800/70 p-1 border border-slate-200/60 dark:border-slate-700/50">
                    <button
                      type="button"
                      onClick={() => setFiltroPesoEmbalagem('todos')}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                        filtroPesoEmbalagem === 'todos'
                          ? 'bg-teal-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Todas as Embalagens (5)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFiltroPesoEmbalagem(60)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                        filtroPesoEmbalagem === 60
                          ? 'bg-teal-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Sacas de 60 kg (3)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFiltroPesoEmbalagem(30)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                        filtroPesoEmbalagem === 30
                          ? 'bg-teal-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Sacas de 30 kg (2)
                    </button>
                  </div>
                </div>

                {/* SEÇÃO 1: SACAS DE 60 KG */}
                {(filtroPesoEmbalagem === 'todos' || filtroPesoEmbalagem === 60) && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
                        Padrão 60 kg (Exportação / Granel & Paletes)
                      </span>
                      <span className="text-[10px] text-slate-400">3 opções</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {(['juta_60', 'paper_60', 'vdp_folha_60'] as TipoEmbalagemExport[]).map((key) => {
                        const item = EMBALAGENS_EXPORT_SPECS[key];
                        const isSelected = tipoEmbalagemExport === key;

                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              setTipoEmbalagemExport(key);
                              setTipoSacaExport(60);
                              if (qtdSacasExport === '' || qtdSacasExport > 500) {
                                setQtdSacasExport(320);
                              }
                            }}
                            className={`p-4 rounded-xl border text-left transition cursor-pointer relative flex flex-col justify-between ${
                              isSelected
                                ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/40 ring-2 ring-teal-500/25 shadow-xs'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <b className="text-sm font-black text-slate-900 dark:text-white block leading-tight">
                                {item.nome.replace(' 60 kg', '')}
                              </b>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                                  isSelected
                                    ? 'bg-teal-600 text-white'
                                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                                }`}>
                                  60 kg
                                </span>
                                {isSelected && (
                                  <CheckCircle2 size={16} className="text-teal-600 dark:text-teal-400" />
                                )}
                              </div>
                            </div>

                            <div className="pt-2 border-t border-slate-200/50 dark:border-slate-800/60 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                              <span>Tara: {item.taraEmbalagemKg.toFixed(2).replace('.', ',')} kg</span>
                              <span>Vol: {item.volumeM3} m³</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* SEÇÃO 2: SACAS DE 30 KG */}
                {(filtroPesoEmbalagem === 'todos' || filtroPesoEmbalagem === 30) && (
                  <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800/60">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                        Linha 30 kg (Cafés Especiais & Microlotes)
                      </span>
                      <span className="text-[10px] text-slate-400">2 opções</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {(['paper_30', 'vdp_folha_30'] as TipoEmbalagemExport[]).map((key) => {
                        const item = EMBALAGENS_EXPORT_SPECS[key];
                        const isSelected = tipoEmbalagemExport === key;

                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              setTipoEmbalagemExport(key);
                              setTipoSacaExport(30);
                              if (qtdSacasExport === '' || qtdSacasExport < 500) {
                                setQtdSacasExport(640);
                              }
                            }}
                            className={`p-4 rounded-xl border text-left transition cursor-pointer relative flex flex-col justify-between ${
                              isSelected
                                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 ring-2 ring-indigo-500/25 shadow-xs'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <b className="text-sm font-black text-slate-900 dark:text-white block leading-tight">
                                {item.nome.replace(' 30 kg', '')}
                              </b>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                                  isSelected
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                                }`}>
                                  30 kg
                                </span>
                                {isSelected && (
                                  <CheckCircle2 size={16} className="text-indigo-600 dark:text-indigo-400" />
                                )}
                              </div>
                            </div>

                            <div className="pt-2 border-t border-slate-200/50 dark:border-slate-800/60 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                              <span>Tara: {item.taraEmbalagemKg.toFixed(2).replace('.', ',')} kg</span>
                              <span>Vol: {item.volumeM3} m³</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* PASSO 3: QUANTIDADE DE SACAS & SOBRA DE ESPAÇO */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-cyan-100 dark:bg-cyan-950 text-cyan-600 dark:text-cyan-400 text-[11px] font-black flex items-center justify-center">
                      3
                    </span>
                    Quantidade & Estufagem de Sacas
                  </span>
                  <span className="text-[11px] font-bold text-slate-500">
                    {calcExport.sacas} sacas = {(calcExport.pesoLiquidoSacasKg / 1000).toFixed(2)} t de café
                  </span>
                </div>

                {/* Atalhos Rápidos para 1 Clique */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                    Selecione um lote padrão ou digite abaixo:
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                    {(embalagemSpec.pesoNominalKg === 60 ? [320, 330, 340, 360] : [640, 680, 700, 720]).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setQtdSacasExport(q)}
                        className={`py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                          qtdSacasExport === q
                            ? 'bg-emerald-600 text-white shadow-xs font-black'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {q} sacas
                      </button>
                    ))}
                  </div>
                </div>

                {/* Input de Quantidade */}
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    value={qtdSacasExport}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '') setQtdSacasExport('');
                      else {
                        const parsed = parseInt(val, 10);
                        setQtdSacasExport(isNaN(parsed) ? 0 : Math.max(0, parsed));
                      }
                    }}
                    placeholder="0"
                    className="w-full text-lg font-black px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-emerald-500"
                  />
                  <span className="absolute right-4 top-3 text-xs font-bold text-slate-400 uppercase">
                    sacas ({embalagemSpec.pesoNominalKg}kg - {embalagemSpec.nome})
                  </span>
                </div>

                {/* CARD DE SOBRA DE ESPAÇO PARA SACAS */}
                <div className="p-3 rounded-xl border transition-all space-y-2 bg-gradient-to-r from-slate-50 to-emerald-50/30 dark:from-slate-800/60 dark:to-emerald-950/20 border-slate-200 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Scale size={14} className="text-emerald-500" />
                      Capacidade Máxima Recomendada:
                    </span>
                    <span className="font-black text-slate-900 dark:text-white">
                      {calcExport.capacidadeMaximaSacas} sacas ({((calcExport.capacidadeMaximaSacas * embalagemSpec.pesoNominalKg) / 1000).toFixed(2)} t)
                    </span>
                  </div>

                  {calcExport.sobraEspacoSacas > 0 ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-emerald-100 dark:border-emerald-900/30">
                      <div>
                        <span className="text-xs font-black text-emerald-600 dark:text-emerald-400 block">
                          Sobram espaço para +{calcExport.sobraEspacoSacas} sacas
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                          {(calcExport.sobraEspacoSacas * embalagemSpec.pesoNominalKg).toLocaleString('pt-BR')} kg livres de café neste contêiner
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setQtdSacasExport(calcExport.capacidadeMaximaSacas)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition cursor-pointer shadow-xs shrink-0 flex items-center gap-1"
                      >
                        <Sparkles size={12} />
                        <span>Preencher Limite ({calcExport.capacidadeMaximaSacas} sacas)</span>
                      </button>
                    </div>
                  ) : calcExport.sacas === calcExport.capacidadeMaximaSacas ? (
                    <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 pt-1 border-t border-emerald-100 dark:border-emerald-900/30">
                      <CheckCircle2 size={14} />
                      <span>Contêiner com capacidade de sacas 100% preenchida no limite seguro!</span>
                    </div>
                  ) : (
                    <div className="text-xs font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1.5 pt-1 border-t border-amber-100 dark:border-amber-900/30">
                      <AlertCircle size={14} />
                      <span>Excede em {calcExport.sacas - calcExport.capacidadeMaximaSacas} sacas a estufagem padrão para este contêiner.</span>
                    </div>
                  )}
                </div>

                {/* Alternância do Modo de Carregamento */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Estufagem:</span>
                    <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                      <button
                        type="button"
                        onClick={() => setModoEstufagemExport('liner')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                          modoEstufagemExport === 'liner'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                        }`}
                      >
                        A Granel (com Liner)
                      </button>
                      <button
                        type="button"
                        onClick={() => setModoEstufagemExport('paletizado')}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                          modoEstufagemExport === 'paletizado'
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                        }`}
                      >
                        Paletizada
                      </button>
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 cursor-pointer select-none text-xs text-slate-600 dark:text-slate-400 font-medium">
                    <input
                      type="checkbox"
                      checked={temForracaoLiner}
                      onChange={(e) => setTemForracaoLiner(e.target.checked)}
                      className="w-3.5 h-3.5 rounded text-emerald-600"
                    />
                    <span>Kit Forração Kraft</span>
                  </label>
                </div>
              </div>

              {/* PASSO 4: APROVEITAMENTO COM VÁCUO (CARGA MISTA / MICROLOTES) */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-xs space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-md bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 text-[11px] font-black flex items-center justify-center">
                      4
                    </span>
                    <span className="text-xs font-black text-slate-900 dark:text-white">
                      Aproveitamento com Vácuo (Carga Mista)
                    </span>
                  </div>

                  <label className="relative inline-flex items-center cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={usarVacuoExport}
                      onChange={(e) => setUsarVacuoExport(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-300 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-indigo-600"></div>
                    <span className="ml-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                      {usarVacuoExport ? 'Ativo' : 'Desativado'}
                    </span>
                  </label>
                </div>

                {usarVacuoExport ? (
                  <div className="space-y-3.5 pt-1 border-t border-slate-100 dark:border-slate-800 animate-fadeIn">
                    {/* Destaque do Cálculo de Espaço Livre para Vácuo */}
                    <div className="p-3 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/40 text-xs">
                      <div className="flex items-center justify-between font-bold text-indigo-900 dark:text-indigo-200">
                        <span className="flex items-center gap-1.5">
                          <Box size={14} className="text-indigo-600 dark:text-indigo-400" />
                          Espaço Livre para Vácuo:
                        </span>
                        <span className="text-sm font-black text-indigo-600 dark:text-indigo-400">
                          Até {calcExport.maxCaixasVacuoCabiveis} caixas cabíveis
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
                        Com as sacas atuais, ainda há cubagem e payload para acomodar até <strong>{calcExport.maxCaixasVacuoCabiveis} caixas</strong> de {vacuoSpec.kgPorCaixa} kg sem exceder o contêiner.
                      </p>
                    </div>

                    {/* Seleção do Tipo de Caixa a Vácuo */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                        Modelo de Caixa a Vácuo:
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {(Object.keys(VACUO_SPECS).map(Number) as TipoVacuoComplementar[]).map((vKey) => {
                          const vSpec = VACUO_SPECS[vKey];
                          const isSel = tipoVacuoExport === vKey;
                          return (
                            <button
                              key={vKey}
                              type="button"
                              onClick={() => setTipoVacuoExport(vKey)}
                              className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                                isSel
                                  ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 ring-2 ring-indigo-500/20 shadow-xs'
                                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300'
                              }`}
                            >
                              <b className="text-xs font-black text-indigo-600 dark:text-indigo-400 block">
                                {vSpec.kgPorCaixa} kg
                              </b>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 block line-clamp-1 mt-0.5">
                                {vSpec.rotulo}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Input de Quantidade e Atalhos */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          Quantidade de Caixas a Vácuo:
                        </label>
                        <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                          {calcExport.caixasVacuo} caixas = {calcExport.pesoLiquidoVacuoKg.toLocaleString('pt-BR')} kg café
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <input
                            type="number"
                            min={0}
                            value={qtdCaixasVacuoExport}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === '') setQtdCaixasVacuoExport('');
                              else {
                                const parsed = parseInt(val, 10);
                                setQtdCaixasVacuoExport(isNaN(parsed) ? 0 : Math.max(0, parsed));
                              }
                            }}
                            placeholder="0"
                            className="w-full text-base font-black px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-indigo-500"
                          />
                          <span className="absolute right-4 top-2.5 text-xs font-bold text-slate-400">
                            caixas
                          </span>
                        </div>

                        {calcExport.maxCaixasVacuoCabiveis > 0 && (
                          <button
                            type="button"
                            onClick={() => setQtdCaixasVacuoExport(calcExport.maxCaixasVacuoCabiveis)}
                            className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition cursor-pointer shrink-0 shadow-xs flex items-center gap-1"
                          >
                            <Sparkles size={12} />
                            <span>Preencher Máx ({calcExport.maxCaixasVacuoCabiveis})</span>
                          </button>
                        )}
                      </div>

                      {/* Atalhos Rápidos para Vácuo */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[10px] font-bold text-slate-400">Atalhos:</span>
                        {[10, 25, 50, 100].map((inc) => (
                          <button
                            key={inc}
                            type="button"
                            onClick={() => setQtdCaixasVacuoExport((prev) => (Number(prev) || 0) + inc)}
                            className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 cursor-pointer"
                          >
                            +{inc} cx
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => setQtdCaixasVacuoExport(0)}
                          className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 text-slate-500 hover:text-rose-600 cursor-pointer"
                        >
                          Zerar
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Ative caso deseje estufar caixas a vácuo (10kg, 12kg padrão, 20kg ou 30kg) aproveitando o espaço restante deste contêiner.
                  </p>
                )}
              </div>
            </div>

            {/* ===================================================== */}
            {/* COLUNA DIREITA: RAIO-X & RESULTADO EM TEMPO REAL     */}
            {/* ===================================================== */}
            <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-4">
              
              <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 border border-slate-800 rounded-3xl p-5 text-white shadow-xl space-y-5">
                
                {/* Cabeçalho do Card de Resultado */}
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <Ship size={16} className="text-emerald-400" />
                    <span className="text-xs font-black uppercase tracking-wider text-slate-200">
                      Resumo da Estufagem
                    </span>
                  </div>

                  <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${
                    calcExport.statusSeguranca === 'IDEAL'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                      : calcExport.statusSeguranca === 'ATENCAO'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                      : 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                  }`}>
                    {calcExport.statusSeguranca === 'IDEAL' ? '✓ Carga Aprovada' : calcExport.statusSeguranca === 'ATENCAO' ? '⚠ Atenção Limite' : '✕ Sobrepeso'}
                  </span>
                </div>

                {/* Visual Esquemático do Contêiner com Segmentação (Sacas + Vácuo + Livre) */}
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-300 flex items-center gap-1.5">
                      <Container size={13} className="text-emerald-400" />
                      {containerSpec.sigla} ({containerSpec.volumeM3} m³)
                    </span>
                    <span className="text-[11px] font-mono text-emerald-400 font-bold">
                      {calcExport.percentualVolume}% volume total
                    </span>
                  </div>

                  {/* Barra Esquemática Segmentada */}
                  <div className="h-10 rounded-xl bg-slate-950/90 border border-slate-700/60 p-1 flex items-center overflow-hidden gap-1">
                    {calcExport.percVolSacas > 0 && (
                      <div
                        className="h-full rounded-lg bg-gradient-to-r from-emerald-600 to-teal-500 transition-all duration-300 flex items-center justify-center text-[10px] font-black text-white px-2 overflow-hidden whitespace-nowrap"
                        style={{ width: `${calcExport.percVolSacas}%` }}
                        title={`${calcExport.sacas} sacas (${calcExport.percVolSacas}% do contêiner)`}
                      >
                        {calcExport.percVolSacas >= 15 ? `${calcExport.sacas} sacas` : `${calcExport.sacas}`}
                      </div>
                    )}

                    {calcExport.percVolVacuo > 0 && (
                      <div
                        className="h-full rounded-lg bg-gradient-to-r from-indigo-600 to-purple-500 transition-all duration-300 flex items-center justify-center text-[10px] font-black text-white px-1.5 overflow-hidden whitespace-nowrap"
                        style={{ width: `${calcExport.percVolVacuo}%` }}
                        title={`${calcExport.caixasVacuo} caixas vácuo (${calcExport.percVolVacuo}% do contêiner)`}
                      >
                        {calcExport.percVolVacuo >= 12 ? `${calcExport.caixasVacuo} cx vácuo` : `${calcExport.caixasVacuo}`}
                      </div>
                    )}

                    {calcExport.percVolLivre > 0 && (
                      <div
                        className="h-full rounded-lg bg-slate-800/60 flex items-center justify-center text-[9px] font-bold text-slate-400 transition-all duration-300"
                        style={{ width: `${calcExport.percVolLivre}%` }}
                      >
                        {calcExport.percVolLivre >= 20 ? `${calcExport.percVolLivre}% livre` : ''}
                      </div>
                    )}
                  </div>

                  {/* Legenda dos Segmentos */}
                  <div className="flex flex-wrap items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-white/5">
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500"></span>
                      <span>Sacas ({calcExport.percVolSacas}%)</span>
                    </span>
                    {calcExport.caixasVacuo > 0 && (
                      <span className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500"></span>
                        <span>Vácuo ({calcExport.percVolVacuo}%)</span>
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-slate-700"></span>
                      <span>Espaço Livre ({calcExport.percVolLivre}%)</span>
                    </span>
                  </div>
                </div>

                {/* KPIs Principais em Grid Compacto */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-white/5 border border-white/5">
                    <span className="text-[10px] text-slate-400 block font-medium">Peso Líquido Café</span>
                    <b className="text-lg font-black text-white block mt-0.5">
                      {calcExport.pesoLiquidoTotalCafeKg.toLocaleString('pt-BR')} kg
                    </b>
                    <span className="text-[10px] text-emerald-400 font-bold block">
                      {(calcExport.pesoLiquidoTotalCafeKg / 1000).toFixed(2).replace('.', ',')} toneladas
                    </span>
                    {calcExport.caixasVacuo > 0 && (
                      <span className="text-[9px] text-slate-400 block mt-0.5">
                        {calcExport.sacas} scs ({calcExport.pesoLiquidoSacasKg.toLocaleString('pt-BR')}kg) + {calcExport.caixasVacuo} cx ({calcExport.pesoLiquidoVacuoKg.toLocaleString('pt-BR')}kg)
                      </span>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-white/5 border border-white/5">
                    <span className="text-[10px] text-slate-400 block font-medium">Peso Bruto Carga</span>
                    <b className="text-lg font-black text-emerald-300 block mt-0.5">
                      {Math.round(calcExport.pesoCargaTotalKg).toLocaleString('pt-BR')} kg
                    </b>
                    <span className="text-[10px] text-slate-400 block">
                      +{Math.round(calcExport.pesoSacasEmbalagemKg + calcExport.pesoBrutoVacuoKg - calcExport.pesoLiquidoVacuoKg + calcExport.pesoPaletesKg + calcExport.pesoAcessoriosKg)} kg tara geral
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-white/5 border border-white/5">
                    <span className="text-[10px] text-slate-400 block font-medium">VGM Estimado (Gate)</span>
                    <b className="text-lg font-black text-cyan-300 block mt-0.5">
                      {Math.round(calcExport.pesoBrutoComContainerKg).toLocaleString('pt-BR')} kg
                    </b>
                    <span className="text-[10px] text-slate-400 block">
                      Inclui contêiner ({containerSpec.taraKg.toLocaleString('pt-BR')} kg)
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-white/5 border border-white/5">
                    <span className="text-[10px] text-slate-400 block font-medium">Uso do Payload</span>
                    <b className="text-lg font-black text-indigo-300 block mt-0.5">
                      {calcExport.percentualPayload.toFixed(1).replace('.', ',')}%
                    </b>
                    <span className="text-[10px] text-slate-400 block">
                      Máx: {containerSpec.payloadMaxKg.toLocaleString('pt-BR')} kg
                    </span>
                  </div>
                </div>

                {/* Botões de Ação: Cópia e PDF Timbrado Oficial */}
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      const texto = `*ESTUFAGEM DE EXPORTAÇÃO • CAPRICORNIO COFFEES*\n` +
                        `📦 *Contêiner:* ${containerSpec.nome}\n` +
                        `☕ *Embalagem:* ${embalagemSpec.nome} (${embalagemSpec.pesoNominalKg} kg)\n` +
                        `🔢 *Sacas:* ${calcExport.sacas} sacas (${(calcExport.pesoLiquidoSacasKg / 1000).toFixed(2)} t de café)\n` +
                        (calcExport.caixasVacuo > 0 ? `📦 *Vácuo Complementar:* ${calcExport.caixasVacuo} caixas de ${vacuoSpec.kgPorCaixa} kg (${(calcExport.pesoLiquidoVacuoKg / 1000).toFixed(2)} t)\n` : '') +
                        (calcExport.sobraEspacoSacas > 0 ? `📐 *Espaço Livre para Sacas:* +${calcExport.sobraEspacoSacas} sacas cabíveis\n` : '') +
                        `🏗️ *Estufagem:* ${modoEstufagemExport === 'liner' ? 'A Granel com Liner' : `Paletizado (${calcExport.qtdPaletes} paletes)`}\n` +
                        `⚖️ *Peso Líquido Total:* ${calcExport.pesoLiquidoTotalCafeKg.toLocaleString('pt-BR')} kg\n` +
                        `📊 *Peso Bruto Carga:* ${Math.round(calcExport.pesoCargaTotalKg).toLocaleString('pt-BR')} kg\n` +
                        `🚢 *VGM Estimado (Porto):* ${Math.round(calcExport.pesoBrutoComContainerKg).toLocaleString('pt-BR')} kg\n` +
                        `_Calculado no CapriNexus Balança & Logística_`;
                      navigator.clipboard.writeText(texto);
                      notify.success('Resumo copiado para a área de transferência!');
                    }}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-emerald-600/20"
                  >
                    <Copy size={14} />
                    <span>Copiar Resumo para Envio</span>
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleBaixarPdfExportacaoOficial}
                      disabled={gerandoPdfExport}
                      className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-rose-600/20 disabled:opacity-50"
                      title="Baixar PDF timbrado oficial da Capricornio Coffees"
                    >
                      <Download size={14} />
                      <span>{gerandoPdfExport ? 'Gerando...' : 'Baixar PDF'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleVisualizarPdfExportacaoOficial}
                      disabled={gerandoPdfExport}
                      className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 font-bold text-xs transition flex items-center justify-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
                      title="Visualizar e Imprimir PDF timbrado no navegador"
                    >
                      <Printer size={14} />
                      <span>Imprimir</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* VISÃO 2: COMPARADOR 30 KG VS 60 KG                        */}
      {/* ========================================================= */}

      {/* ========================================================= */}
      {/* VISÃO 2: COMPARADOR 30 KG VS 60 KG                        */}
      {/* ========================================================= */}
      {subVisao === 'comparador' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Otimização Logística
              </span>
              <h3 className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                30 kg ou 60 kg? Comparativo de Eficiência de Carga
              </h3>
              <p className="text-xs text-slate-500">
                Compare as duas embalagens para o mesmo peso total de café e escolha a opção mais econômica em frete e paletes.
              </p>
            </div>
          </div>

          <div className="max-w-md">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Peso Desejado da Carga (kg de café):
            </label>
            <div className="relative">
              <input
                type="number"
                min={1}
                step={60}
                value={compararPesoKg}
                onChange={e => setCompararPesoKg(e.target.value === '' ? '' : parseInt(e.target.value) || 0)}
                placeholder="Ex.: 12000"
                className="w-full text-base font-bold px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
              <span className="absolute right-4 top-3 text-xs font-bold text-slate-400">
                kg
              </span>
            </div>
          </div>

          {resultadoComparacao && (
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Opção 30 kg */}
                <div className={`p-5 rounded-2xl border transition ${
                  resultadoComparacao.melhor.type === 30
                    ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 ring-1 ring-emerald-500/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40'
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-lg font-black text-indigo-600 dark:text-indigo-400">Sacas de 30 kg</span>
                    {resultadoComparacao.melhor.type === 30 && (
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500 text-white">
                        Mais Eficiente
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <p>Total de Sacas: <strong>{resultadoComparacao.alt30.bags.toLocaleString('pt-BR')} sacas</strong></p>
                    <p>Paletes Necessários: <strong className="text-indigo-600 dark:text-indigo-400 text-sm">{resultadoComparacao.alt30.pallets} paletes</strong></p>
                    <p>Peso dos Paletes: <strong>{resultadoComparacao.alt30.palletWeight.toLocaleString('pt-BR')} kg</strong></p>
                    <p className="pt-2 border-t border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white">
                      Peso Bruto Total: <strong>{resultadoComparacao.alt30.gross.toLocaleString('pt-BR')} kg</strong>
                    </p>
                  </div>
                </div>

                {/* Opção 60 kg */}
                <div className={`p-5 rounded-2xl border transition ${
                  resultadoComparacao.melhor.type === 60
                    ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 ring-1 ring-emerald-500/30'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40'
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-lg font-black text-rose-600 dark:text-rose-400">Sacas de 60 kg</span>
                    {resultadoComparacao.melhor.type === 60 && (
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-500 text-white">
                        Mais Eficiente
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <p>Total de Sacas: <strong>{resultadoComparacao.alt60.bags.toLocaleString('pt-BR')} sacas</strong></p>
                    <p>Paletes Necessários: <strong className="text-rose-600 dark:text-rose-400 text-sm">{resultadoComparacao.alt60.pallets} paletes</strong></p>
                    <p>Peso dos Paletes: <strong>{resultadoComparacao.alt60.palletWeight.toLocaleString('pt-BR')} kg</strong></p>
                    <p className="pt-2 border-t border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white">
                      Peso Bruto Total: <strong>{resultadoComparacao.alt60.gross.toLocaleString('pt-BR')} kg</strong>
                    </p>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/40 text-xs text-indigo-900 dark:text-indigo-200 flex items-center gap-2">
                <Info size={16} className="shrink-0 text-indigo-500" />
                <span>
                  Para {resultadoComparacao.pesoAlvo.toLocaleString('pt-BR')} kg de café, a alternativa que ocupa menos paletes e otimiza a carreta é <strong>{resultadoComparacao.melhor.type} kg</strong> ({resultadoComparacao.melhor.pallets} paletes).
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================= */}
      {/* VISÃO 3: MODELOS DE PALETE                                */}
      {/* ========================================================= */}
      {subVisao === 'modelos' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Padrões Operacionais
              </span>
              <h3 className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                Modelos e Especificações de Palete
              </h3>
              <p className="text-xs text-slate-500">
                Cadastre e selecione padrões especiais utilizados por clientes, armazéns portuários ou exportação.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {modelos.map(m => (
              <div
                key={m.id}
                className={`p-4 rounded-2xl border transition space-y-2 ${
                  m.id === selectedModelId
                    ? 'border-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/20'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between">
                  <strong className="text-sm text-slate-900 dark:text-white">{m.name}</strong>
                  {m.id === 'padrao' ? (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                      Oficial
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setModelos(prev => prev.filter(item => item.id !== m.id))}
                      className="text-rose-500 hover:text-rose-700 p-1"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>

                <div className="text-xs text-slate-500 space-y-1">
                  <p>Dimensões: <strong>{m.width.toFixed(2).replace('.', ',')} × {m.length.toFixed(2).replace('.', ',')} m</strong> · Tara: <strong>{m.weight} kg</strong></p>
                  <p>Sacas 30 kg: <strong>{m.cap30} sacas</strong> (Altura: {m.height30.toFixed(2).replace('.', ',')} m)</p>
                  <p>Sacas 60 kg: <strong>{m.cap60} sacas</strong> (Altura: {m.height60.toFixed(2).replace('.', ',')} m)</p>
                </div>

                {m.id !== selectedModelId && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedModelId(m.id);
                      notify.success(`Modelo "${m.name}" selecionado como ativo!`);
                    }}
                    className="w-full py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 transition"
                  >
                    Usar este modelo
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* VISÃO 4: HISTÓRICO DE CÁLCULOS                            */}
      {/* ========================================================= */}
      {subVisao === 'historico' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Memória da Balança
              </span>
              <h3 className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                Histórico de Cálculos Recentes ({historico.length})
              </h3>
              <p className="text-xs text-slate-500">
                Consulte e restaure planos operacionais calculados nesta estação de trabalho.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={buscaHistorico}
                onChange={e => setBuscaHistorico(e.target.value)}
                placeholder="Buscar por código, placa, contrato..."
                className="text-xs px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              />
              {historico.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Deseja realmente limpar todo o histórico de cálculos?')) {
                      setHistorico([]);
                      notify.info('Histórico apagado.');
                    }
                  }}
                  className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
                  title="Limpar histórico"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          </div>

          {historico.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              Nenhum cálculo registrado ainda. Realize uma paletização na aba "Calculadora" para alimentar o histórico.
            </div>
          ) : (
            <div className="space-y-2.5">
              {historico
                .filter(item => {
                  const termo = buscaHistorico.toLowerCase();
                  return (
                    item.code.toLowerCase().includes(termo) ||
                    item.pedido.toLowerCase().includes(termo) ||
                    item.cliente.toLowerCase().includes(termo) ||
                    item.placa.toLowerCase().includes(termo)
                  );
                })
                .map((item) => (
                  <div
                    key={item.code}
                    className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-600 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-indigo-600 dark:text-indigo-400">
                          {item.code}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800">
                          {item.q} sacas ({item.type} kg)
                        </span>
                        {item.placa !== 'Não informado' && (
                          <span className="text-[10px] font-mono bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 px-1.5 py-0.5 rounded font-bold">
                            {item.placa}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {item.dateText} · <strong>{item.total} palete(s)</strong> · {item.grossWeight.toLocaleString('pt-BR')} kg bruto · Cliente: {item.cliente}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRestaurarHistorico(item)}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition self-end sm:self-auto cursor-pointer"
                    >
                      Abrir Plano
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
