import React from 'react';
import {
  Warehouse,
  Building2,
  Factory,
  Boxes,
  Coffee,
  Download,
  Truck,
  Wrench,
  FlaskConical,
  Gauge,
  Cog,
  Scale,
  Flame,
  Layers,
  Home,
  Cpu
} from 'lucide-react';
import { AssetRecord, MacroArea, AssetCategory, DocumentRevision, SubCategory, PlantRoom, SetorPatrimonial } from './types';

export const MACRO_AREAS_INFO: Record<string, { label: string; code: string; bg: string; text: string; }> = {
  RECEBIMENTO: { label: 'Recebimento e Limpeza', code: 'REC', bg: 'bg-emerald-50 dark:bg-emerald-900/20', text: 'text-emerald-700 dark:text-emerald-400' },
  ARMAZEM_EXPEDICAO: { label: 'Armazém e Expedição', code: 'ARM-EXP', bg: 'bg-blue-50 dark:bg-blue-900/20', text: 'text-blue-700 dark:text-blue-400' },
  REBENEFICIO: { label: 'Rebenefício', code: 'REB', bg: 'bg-amber-50 dark:bg-amber-900/20', text: 'text-amber-700 dark:text-amber-400' },
  QUALIDADE_LAB: { label: 'Qualidade e Laboratório', code: 'QLD-LAB', bg: 'bg-purple-50 dark:bg-purple-900/20', text: 'text-purple-700 dark:text-purple-400' },
  ACESSO_LOGISTICA: { label: 'Acesso e Logística', code: 'LOG', bg: 'bg-slate-50 dark:bg-slate-900/20', text: 'text-slate-700 dark:text-slate-400' },
  ADMINISTRATIVO: { label: 'Administrativo', code: 'ADM', bg: 'bg-cyan-50 dark:bg-cyan-900/20', text: 'text-cyan-700 dark:text-cyan-400' },
  MANUTENCAO_OFICINA: { label: 'Manutenção e Oficina', code: 'MAN', bg: 'bg-rose-50 dark:bg-rose-900/20', text: 'text-rose-700 dark:text-rose-400' },
  SALA_COMPRESSORES: { label: 'Sala de Compressores', code: 'CMP', bg: 'bg-stone-50 dark:bg-stone-900/20', text: 'text-stone-700 dark:text-stone-400' },
};

export const AVAILABLE_SECTOR_ICONS = [
  { key: 'Warehouse', label: 'Armazém / Galpão', icon: Warehouse },
  { key: 'Factory', label: 'Fábrica / Indústria', icon: Factory },
  { key: 'Building2', label: 'Prédio / Sede', icon: Building2 },
  { key: 'Boxes', label: 'Estoque / Paletes', icon: Boxes },
  { key: 'Coffee', label: 'Rebenefício / Café', icon: Coffee },
  { key: 'Download', label: 'Recebimento / Descarga', icon: Download },
  { key: 'Truck', label: 'Logística / Pátio', icon: Truck },
  { key: 'Wrench', label: 'Oficina / Manutenção', icon: Wrench },
  { key: 'FlaskConical', label: 'Laboratório / Prova', icon: FlaskConical },
  { key: 'Gauge', label: 'Compressores / Utilidades', icon: Gauge },
  { key: 'Scale', label: 'Balança / Pesagem', icon: Scale },
  { key: 'Flame', label: 'Torrefação / Caldeira', icon: Flame },
  { key: 'Cog', label: 'Máquinas / Motores', icon: Cog },
  { key: 'Cpu', label: 'TI / Automação', icon: Cpu },
  { key: 'Home', label: 'Instalações Prediais', icon: Home },
  { key: 'Layers', label: 'Setor Geral', icon: Layers },
];

export const SECTOR_ICON_MAP: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  Warehouse,
  Factory,
  Building2,
  Boxes,
  Coffee,
  Download,
  Truck,
  Wrench,
  FlaskConical,
  Gauge,
  Scale,
  Flame,
  Cog,
  Cpu,
  Home,
  Layers
};

export const getSectorIcon = (
  setor?: Partial<SetorPatrimonial> | null,
  size: number = 18,
  className: string = ''
): React.ReactNode => {
  if (!setor) return React.createElement(Warehouse, { size, className });

  // 1. Ícone explicitamente configurado pelo usuário
  if (setor.icone && SECTOR_ICON_MAP[setor.icone]) {
    const IconComp = SECTOR_ICON_MAP[setor.icone];
    return React.createElement(IconComp, { size, className });
  }

  // 2. Mapeamento por ID padrão
  const idUpper = String(setor.id || '').toUpperCase();
  if (idUpper === 'REBENEFICIO') return React.createElement(Coffee, { size, className });
  if (idUpper === 'RECEBIMENTO') return React.createElement(Download, { size, className });
  if (idUpper === 'ARMAZEM_EXPEDICAO' || idUpper.includes('EXPEDICAO')) return React.createElement(Boxes, { size, className });
  if (idUpper === 'QUALIDADE_LAB' || idUpper.includes('LAB')) return React.createElement(FlaskConical, { size, className });
  if (idUpper === 'MANUTENCAO_OFICINA' || idUpper.includes('MANUT')) return React.createElement(Wrench, { size, className });
  if (idUpper === 'SALA_COMPRESSORES' || idUpper.includes('COMPRESS')) return React.createElement(Gauge, { size, className });
  if (idUpper === 'ADMINISTRATIVO' || idUpper.includes('ADM')) return React.createElement(Building2, { size, className });
  if (idUpper === 'ACESSO_LOGISTICA' || idUpper.includes('LOG')) return React.createElement(Truck, { size, className });

  // 3. Mapeamento inteligente por palavras-chave no nome do setor
  const nameLower = String(setor.nome || '').toLowerCase();
  if (nameLower.includes('café') || nameLower.includes('rebenef')) return React.createElement(Coffee, { size, className });
  if (nameLower.includes('receb') || nameLower.includes('descarga') || nameLower.includes('moega')) return React.createElement(Download, { size, className });
  if (nameLower.includes('armaz') || nameLower.includes('estoque') || nameLower.includes('palet') || nameLower.includes('sacaria')) return React.createElement(Boxes, { size, className });
  if (nameLower.includes('lab') || nameLower.includes('qualidade') || nameLower.includes('degust') || nameLower.includes('cupping')) return React.createElement(FlaskConical, { size, className });
  if (nameLower.includes('ofic') || nameLower.includes('manut') || nameLower.includes('mecân') || nameLower.includes('elétr')) return React.createElement(Wrench, { size, className });
  if (nameLower.includes('compress') || nameLower.includes('utilidade') || nameLower.includes('subest')) return React.createElement(Gauge, { size, className });
  if (nameLower.includes('adm') || nameLower.includes('escrit') || nameLower.includes('diret') || nameLower.includes('recep')) return React.createElement(Building2, { size, className });
  if (nameLower.includes('log') || nameLower.includes('transp') || nameLower.includes('pátio') || nameLower.includes('caminh')) return React.createElement(Truck, { size, className });
  if (nameLower.includes('balan') || nameLower.includes('pesag')) return React.createElement(Scale, { size, className });
  if (nameLower.includes('torr') || nameLower.includes('caldeir') || nameLower.includes('fog')) return React.createElement(Flame, { size, className });

  // 4. Fallback padrão elegante e industrial (nunca bolinha vazia)
  return React.createElement(Warehouse, { size, className });
};

export const DEFAULT_SETORES_PATRIMONIAIS: SetorPatrimonial[] = [
  {
    id: 'REBENEFICIO',
    nome: 'Rebenefício de Café',
    unidade: 'Matriz Capricornio',
    codigo: 'REB',
    cor: 'amber',
    icone: 'Coffee',
    descricao: 'Processamento, padronização e separação densimétrica e óptica de cafés especiais',
    ambientes: [
      'Linha 1 - Rebenefício de Café',
      'Linha 2 - Seleção Óptica',
      'Catadores Densimétricos',
      'Padronização e Peneiras',
      'Silos Pulmão'
    ]
  },
  {
    id: 'RECEBIMENTO',
    nome: 'Recebimento e Limpeza',
    unidade: 'Matriz Capricornio',
    codigo: 'REC',
    cor: 'emerald',
    icone: 'Download',
    descricao: 'Moegas de descarga, pré-limpeza e estocagem inicial',
    ambientes: [
      'Moega de Recebimento',
      'Máquinas de Pré-Limpeza',
      'Silos de Espera',
      'Balança Rodoviária'
    ]
  },
  {
    id: 'ARMAZEM_EXPEDICAO',
    nome: 'Armazém e Expedição',
    unidade: 'Matriz Capricornio',
    codigo: 'ARM',
    cor: 'blue',
    icone: 'Boxes',
    descricao: 'Armazenagem de café em sacaria e big bags, paletização e docas de expedição',
    ambientes: [
      'Armazém Geral de Sacaria',
      'Área de Big Bags',
      'Doca de Carga e Expedição',
      'Pátio de Carregamento'
    ]
  },
  {
    id: 'QUALIDADE_LAB',
    nome: 'Qualidade e Laboratório',
    unidade: 'Matriz Capricornio',
    codigo: 'LAB',
    cor: 'purple',
    icone: 'FlaskConical',
    descricao: 'Laboratório de classificação física, prova de xícara (cupping) e torra de amostras',
    ambientes: [
      'Laboratório de Classificação Física',
      'Sala de Cupping / Degustação',
      'Sala de Torra de Amostras'
    ]
  },
  {
    id: 'MANUTENCAO_OFICINA',
    nome: 'Manutenção e Oficina',
    unidade: 'Matriz Capricornio',
    codigo: 'MAN',
    cor: 'rose',
    icone: 'Wrench',
    descricao: 'Oficinas de mecânica industrial, elétrica, bancada de testes e usinagem',
    ambientes: [
      'Oficina Mecânica',
      'Oficina Elétrica',
      'Bancada de Solda e Ajustagem',
      'Armário de Ferramentas Especiais'
    ]
  },
  {
    id: 'SALA_COMPRESSORES',
    nome: 'Sala de Compressores e Utilidades',
    unidade: 'Matriz Capricornio',
    codigo: 'CMP',
    cor: 'stone',
    icone: 'Gauge',
    descricao: 'Geração de ar comprimido, subestação elétrica e transformadores de alta potência',
    ambientes: [
      'Central de Ar Comprimido',
      'Subestação Elétrica / Transformadores',
      'Gerador de Emergência'
    ]
  },
  {
    id: 'ADMINISTRATIVO',
    nome: 'Administrativo e Escritórios',
    unidade: 'Matriz Capricornio',
    codigo: 'ADM',
    cor: 'cyan',
    icone: 'Building2',
    descricao: 'Salas administrativas, faturamento, diretoria, TI e infraestrutura predial',
    ambientes: [
      'Recepção / Diretoria',
      'Sala de TI e Servidores',
      'Escritório Operacional',
      'Refeitório e Vestiários'
    ]
  },
  {
    id: 'ACESSO_LOGISTICA',
    nome: 'Acesso e Logística',
    unidade: 'Matriz Capricornio',
    codigo: 'LOG',
    cor: 'slate',
    icone: 'Truck',
    descricao: 'Portarias de controle, pátio externo de manobras e infraestrutura perimetral',
    ambientes: [
      'Portaria Principal',
      'Estacionamento de Caminhões',
      'Guarita de Segurança'
    ]
  }
];

export const ASSET_CATEGORIES: { key: AssetCategory; label: string; iconName: string }[] = [
  { key: 'MAQUINA', label: 'Máquinas', iconName: 'Cog' },
  { key: 'MOTOR_MAQUINA', label: 'Motores das Máquinas', iconName: 'Zap' },
  { key: 'ELEVADOR', label: 'Elevadores', iconName: 'ArrowUpCircle' },
  { key: 'MOTOR_ELEVADOR', label: 'Motores dos Elevadores', iconName: 'Power' },
  { key: 'CAIXA_ESTEIRA', label: 'Caixas e Esteiras', iconName: 'Layers' },
  { key: 'EQUIPAMENTO_LAB', label: 'Equipamentos Lab.', iconName: 'FlaskConical' },
  { key: 'COMPRESSOR_AR', label: 'Compressores de Ar', iconName: 'Wind' },
  { key: 'EMPILHADEIRA_VEICULO', label: 'Empilhadeiras / Veículos', iconName: 'Truck' },
  { key: 'TI_ESCRITORIO', label: 'T.I / Escritório', iconName: 'Monitor' },
  { key: 'INFRAESTRUTURA_PREDIAL', label: 'Infraestrutura Predial', iconName: 'Building' },
  { key: 'FERRAMENTA_OFICINA', label: 'Ferramentas de Oficina', iconName: 'Wrench' }
];

export const SUB_CATEGORIES: SubCategory[] = [
  { id: 'rec_moega', name: 'Moega de Recebimento', macroArea: 'RECEBIMENTO_LIMPEZA', code: 'REC-MOE-00', hasSubCategories: true },
  { id: 'rec_limpeza', name: 'Máquinas de Limpeza', macroArea: 'RECEBIMENTO_LIMPEZA', code: 'REC-LIM-00', hasSubCategories: true }
];

export const TECHNICAL_SUB_CATEGORIES: { key: string; label: string; iconName: string; category: AssetCategory }[] = [
  { key: 'maquinas', label: 'Máquinas Principais', iconName: 'Cog', category: 'MAQUINA' }
];

// Array oficial de ativos industriais pré-cadastrados para os setores da Capricornio Coffees
export const DEFAULT_ASSET_RECORDS: AssetRecord[] = [
  {
    id: 'asset_cap_test_001',
    tag: 'CAP-TEST-001',
    description: 'Elevador de Canecas 01 (Teste QR)',
    manufacturer: 'Pinhalense',
    model: 'EC-50',
    serialNumber: 'SN-TEST-2026',
    macroArea: 'RECEBIMENTO',
    setor: 'Recebimento e Limpeza',
    room: 'Moega de Recebimento',
    category: 'ELEVADOR',
    voltage: 'TRIFÁSICO 380V',
    power: '7.5 CV',
    status: 'ATIVO',
    notes: 'Ativo de teste para validação de leitura mobile de QR Code.',
    is_test: true
  }
];

export const INITIAL_ASSET_RECORDS: AssetRecord[] = [];

export const INITIAL_REVISIONS: DocumentRevision[] = [];

export const PLANT_ROOMS: PlantRoom[] = [{ id: 'geral', name: 'Geral', macroArea: 'ARMAZEM_EXPEDICAO', code: 'GERAL' }];

export const INITIAL_PLANT_ROOMS: PlantRoom[] = [
  { id: 'sala-geral', name: 'Sala Geral', macroArea: 'ARMAZEM_EXPEDICAO', code: 'SG-01' }
];
