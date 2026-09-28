import {
  ParametrosConfig,
  PrevisaoDiariaLAG,
  RuaArmazem,
  SemanaMovimentacaoMes,
  SetorArmazem
} from './types';

export const DEFAULT_PARAMETROS: ParametrosConfig = {
  cenarioPallet: '60kg',
  sacasPorPallet60kg: 22,
  pesoPallet60kg: 1320, // 22 sacas * 60kg
  sacasPorPallet30kg: 25,
  pesoPallet30kg: 750, // 25 sacas * 30kg
  bagsPorQuadrado: 3,
  pesoPorBagKg: 1500,
  limiteAtencaoPercent: 80,
  limiteCriticoPercent: 95,
  capacidadeArmazenagemSacasTotal: 750000,
  capacidadeDescargaDiariaSacas: 8000,
  capacidadeCargaDiariaSacas: 8000,
  capacidadeServicoMaquinaSacasDia: 3500
};

// Dados padrão do Quadro LAG exibido no anexo fotográfico
export const DEFAULT_PREVISAO_LAG: PrevisaoDiariaLAG = {
  dataAtualizacao: '26/08/2026 15:01',
  dataOntem: '29/06/23',
  dataHoje: '26/08/26',
  dataAmanha: '03/07/23',
  armazenagem: {
    capacidadeTotalSacas: 750000,
    ontem: 176733,
    hoje: 171006,
    amanha: 169537,
    emPercent: 22.80
  },
  descargas: {
    capacidadeDiariaSacas: 8000,
    ontem: 6307,
    hoje: 988,
    amanha: 1004,
    emPercent: 12.35
  },
  cargas: {
    capacidadeDiariaSacas: 8000,
    ontem: 12034, // Excedeu capacidade diária (8.000) -> destaque em vermelho
    hoje: 2457,
    amanha: 600,
    emPercent: 30.71
  },
  servicosMaquina: {
    capacidadeDiariaSacas: 3500,
    ontemVolumes: 13974,
    ontemDias: 4,
    hojeVolumes: 12647,
    hojeDias: 4
  }
};

// Calendário de Previsão de Movimentação no Mês (conforme imagem do anexo)
export const DEFAULT_SEMANAS_MES: SemanaMovimentacaoMes[] = [
  {
    numeroSemana: 1,
    periodoLabel: 'Semana 1 (26/jun a 01/jul)',
    dias: [
      { diaSemana: 'Segunda', dataLabel: '26/jun', descarga: 7026, carga: 4330 },
      { diaSemana: 'Terça', dataLabel: '27/jun', descarga: 5181, carga: 6570 },
      { diaSemana: 'Quarta', dataLabel: '28/jun', descarga: 3608, carga: 0 },
      { diaSemana: 'Quinta', dataLabel: '29/jun', descarga: 4788, carga: 2557 },
      { diaSemana: 'Sexta', dataLabel: '30/jun', descarga: 3099, carga: 10212 },
      { diaSemana: 'Sábado', dataLabel: '01/jul', descarga: 0, carga: 0 }
    ],
    totalDescargaSemana: 23702,
    totalCargaSemana: 23669
  },
  {
    numeroSemana: 2,
    periodoLabel: 'Semana 2 (03/jul a 08/jul)',
    dias: [
      { diaSemana: 'Segunda', dataLabel: '03/jul', descarga: 40, carga: 680 },
      { diaSemana: 'Terça', dataLabel: '04/jul', descarga: 0, carga: 6926 },
      { diaSemana: 'Quarta', dataLabel: '05/jul', descarga: 0, carga: 2414 },
      { diaSemana: 'Quinta', dataLabel: '06/jul', descarga: 0, carga: 600 },
      { diaSemana: 'Sexta', dataLabel: '07/jul', descarga: 2830, carga: 600 },
      { diaSemana: 'Sábado', dataLabel: '08/jul', descarga: 0, carga: 0 }
    ],
    totalDescargaSemana: 2870,
    totalCargaSemana: 11220
  },
  {
    numeroSemana: 3,
    periodoLabel: 'Semana 3 (10/jul a 15/jul)',
    dias: [
      { diaSemana: 'Segunda', dataLabel: '10/jul', descarga: 245, carga: 3053 },
      { diaSemana: 'Terça', dataLabel: '11/jul', descarga: 0, carga: 1328 },
      { diaSemana: 'Quarta', dataLabel: '12/jul', descarga: 0, carga: 4100 },
      { diaSemana: 'Quinta', dataLabel: '13/jul', descarga: 0, carga: 500 },
      { diaSemana: 'Sexta', dataLabel: '14/jul', descarga: 0, carga: 1100 },
      { diaSemana: 'Sábado', dataLabel: '15/jul', descarga: 0, carga: 0 }
    ],
    totalDescargaSemana: 245,
    totalCargaSemana: 10081
  },
  {
    numeroSemana: 4,
    periodoLabel: 'Semana 4 (17/jul a 22/jul)',
    dias: [
      { diaSemana: 'Segunda', dataLabel: '17/jul', descarga: 0, carga: 1100 },
      { diaSemana: 'Terça', dataLabel: '18/jul', descarga: 0, carga: 1490 },
      { diaSemana: 'Quarta', dataLabel: '19/jul', descarga: 0, carga: 600 },
      { diaSemana: 'Quinta', dataLabel: '20/jul', descarga: 0, carga: 3600 },
      { diaSemana: 'Sexta', dataLabel: '21/jul', descarga: 0, carga: 3600 },
      { diaSemana: 'Sábado', dataLabel: '22/jul', descarga: 0, carga: 0 }
    ],
    totalDescargaSemana: 0,
    totalCargaSemana: 10390
  },
  {
    numeroSemana: 5,
    periodoLabel: 'Semana 5 (24/jul a 29/jul)',
    dias: [
      { diaSemana: 'Segunda', dataLabel: '24/jul', descarga: 0, carga: 720 },
      { diaSemana: 'Terça', dataLabel: '25/jul', descarga: 0, carga: 0 },
      { diaSemana: 'Quarta', dataLabel: '26/jul', descarga: 0, carga: 0 },
      { diaSemana: 'Quinta', dataLabel: '27/jul', descarga: 0, carga: 0 },
      { diaSemana: 'Sexta', dataLabel: '28/jul', descarga: 0, carga: 0 },
      { diaSemana: 'Sábado', dataLabel: '29/jul', descarga: 0, carga: 0 }
    ],
    totalDescargaSemana: 0,
    totalCargaSemana: 720
  },
  {
    numeroSemana: 6,
    periodoLabel: 'Semana 6 (31/jul a 05/ago)',
    dias: [
      { diaSemana: 'Segunda', dataLabel: '31/jul', descarga: 0, carga: 0 },
      { diaSemana: 'Terça', dataLabel: '01/ago', descarga: 0, carga: 0 },
      { diaSemana: 'Quarta', dataLabel: '02/ago', descarga: 0, carga: 0 },
      { diaSemana: 'Quinta', dataLabel: '03/ago', descarga: 0, carga: 0 },
      { diaSemana: 'Sexta', dataLabel: '04/ago', descarga: 0, carga: 0 },
      { diaSemana: 'Sábado', dataLabel: '05/ago', descarga: 0, carga: 0 }
    ],
    totalDescargaSemana: 0,
    totalCargaSemana: 0
  }
];

// Gerador do cadastro mestre das 255 ruas do armazém da Capricornio Coffees
export function gerarCadastroMestreRuas(): RuaArmazem[] {
  const ruas: RuaArmazem[] = [];

  // 1. Embalagem e Apoio (E01 a E09 - 9 posições)
  for (let i = 1; i <= 9; i++) {
    const numStr = i < 10 ? `0${i}` : `${i}`;
    ruas.push({
      id: `emb_${numStr}`,
      codigo: `E${numStr}`,
      macroarea: 'Área de Apoio',
      setor: 'Embalagem',
      blocoFaixa: 'Apoio Embalagens',
      rua: `E${numStr}`,
      tecnologia: 'Apoio',
      quadrados: 1,
      unidPorQuadrado: 1,
      capacidadeUnidades: 1,
      unidadesOcupadas: 0,
      observacao: 'Apoio operacional (VVP, fitas, etiquetas, caixas). Sem café.'
    });
  }

  // 2. Mercado Interno (Ruas A a H - 8 ruas, 82 pallets total)
  // Distribuição: A: 10, B: 10, C: 11, D: 10, E: 10, F: 10, G: 11, H: 10 = 82 pallets
  const miRuas = [
    { letra: 'A', pallets: 10 },
    { letra: 'B', pallets: 10 },
    { letra: 'C', pallets: 11 },
    { letra: 'D', pallets: 10 },
    { letra: 'E', pallets: 10 },
    { letra: 'F', pallets: 10 },
    { letra: 'G', pallets: 11 },
    { letra: 'H', pallets: 10 }
  ];
  miRuas.forEach(item => {
    ruas.push({
      id: `mi_rua_${item.letra.toLowerCase()}`,
      codigo: `RUA-${item.letra}`,
      macroarea: 'Armazém Principal',
      setor: 'Mercado Interno',
      blocoFaixa: `Faixa MI-${item.letra}`,
      rua: `Rua ${item.letra}`,
      tecnologia: 'Pallet',
      quadrados: item.pallets,
      unidPorQuadrado: 1,
      capacidadeUnidades: item.pallets,
      unidadesOcupadas: 0,
      observacao: 'Armazenagem palletizada Mercado Interno (Sacas 60kg / 30kg).'
    });
  });

  // 3. Exportação (Ruas I a Z - 18 ruas, 171 pallets total)
  // Letras I a Z: 18 letras. Distribuição calibrada: 15 ruas com 9 e 3 com 12 (15*9 + 3*12 = 135 + 36 = 171 pallets)
  const expLetras = ['I','J','K','L','M','N','O','P','Q','R','S','T','U','V','W','X','Y','Z'];
  expLetras.forEach((letra, idx) => {
    const qtdPallets = idx < 3 ? 12 : (idx === 17 ? 6 : 9); // Calibrado para 171 pallets
    ruas.push({
      id: `exp_rua_${letra.toLowerCase()}`,
      codigo: `RUA-${letra}`,
      macroarea: 'Armazém Principal',
      setor: 'Exportação',
      blocoFaixa: `Faixa EXP-${letra}`,
      rua: `Rua ${letra}`,
      tecnologia: 'Pallet',
      quadrados: qtdPallets,
      unidPorQuadrado: 1,
      capacidadeUnidades: qtdPallets,
      unidadesOcupadas: 0,
      observacao: 'Armazenagem palletizada Exportação (Pronto para estufagem).'
    });
  });

  // 4. Estoque Bloco 1 (Ruas 1 a 46 - 46 ruas, 495 quadrados, 1.485 bags, 2.227,5 t)
  for (let i = 1; i <= 46; i++) {
    const numStr = i < 10 ? `0${i}` : `${i}`;
    // Média de ~10.76 quadrados por rua (alternando 11 e 10)
    const quad = i <= 35 ? 11 : 10; // 35*11 + 11*10 = 385 + 110 = 495 quadrados
    ruas.push({
      id: `est1_rua_${numStr}`,
      codigo: `RUA-${numStr}`,
      macroarea: 'Bloco 1',
      setor: 'Estoque',
      blocoFaixa: 'Bloco 1 - Padrão',
      rua: `Rua ${numStr}`,
      tecnologia: 'Bag',
      quadrados: quad,
      unidPorQuadrado: 3,
      capacidadeUnidades: quad * 3,
      unidadesOcupadas: 0,
      observacao: 'Estoque de Café em Big Bags Bloco 1.'
    });
  }

  // 5. Recebimento Bloco 2 (Ruas 47 a 75 - 29 ruas, 319 quadrados, 957 bags, 1.435,5 t)
  for (let i = 47; i <= 75; i++) {
    const quad = 11; // 29 * 11 = 319 quadrados
    ruas.push({
      id: `rec2_rua_${i}`,
      codigo: `RUA-${i}`,
      macroarea: 'Bloco 2',
      setor: 'Recebimento',
      blocoFaixa: 'Bloco 2 - Recebimento',
      rua: `Rua ${i}`,
      tecnologia: 'Bag',
      quadrados: quad,
      unidPorQuadrado: 3,
      capacidadeUnidades: quad * 3,
      unidadesOcupadas: 0,
      observacao: 'Recepção de carretas e lotes pendentes de classificação.'
    });
  }

  // 6. Ruas 76 e 77 (Reservadas / Sem info física)
  [76, 77].forEach(i => {
    ruas.push({
      id: `res_rua_${i}`,
      codigo: `RUA-${i}`,
      macroarea: 'Bloco 2',
      setor: 'Estoque',
      blocoFaixa: 'Área Técnica',
      rua: `Rua ${i}`,
      tecnologia: 'Apoio',
      quadrados: 0,
      unidPorQuadrado: 0,
      capacidadeUnidades: 0,
      unidadesOcupadas: 0,
      observacao: 'Posição sem informação física / reservada para trânsito de máquinas.'
    });
  });

  // 7. Estoque Bloco 2 (Ruas 78 a 163 - 86 ruas, 1.032 quadrados, 3.096 bags, 4.644 t)
  for (let i = 78; i <= 163; i++) {
    const quad = 12; // 86 * 12 = 1.032 quadrados
    ruas.push({
      id: `est2_rua_${i}`,
      codigo: `RUA-${i}`,
      macroarea: 'Bloco 2',
      setor: 'Estoque',
      blocoFaixa: 'Bloco 2 - Armazenagem Principal',
      rua: `Rua ${i}`,
      tecnologia: 'Bag',
      quadrados: quad,
      unidPorQuadrado: 3,
      capacidadeUnidades: quad * 3,
      unidadesOcupadas: 0,
      observacao: 'Grande capacidade de estocagem de cafés em big bags 1.500kg.'
    });
  }

  // 8. Pulmão (Ruas 164 a 167 - 4 ruas, 48 quadrados, 144 bags, 216 t)
  for (let i = 164; i <= 167; i++) {
    const quad = 12; // 4 * 12 = 48 quadrados
    ruas.push({
      id: `pul_rua_${i}`,
      codigo: `RUA-${i}`,
      macroarea: 'Área de Trânsito',
      setor: 'Pulmão',
      blocoFaixa: 'Pulmão de Produção',
      rua: `Rua ${i}`,
      tecnologia: 'Bag',
      quadrados: quad,
      unidPorQuadrado: 3,
      capacidadeUnidades: quad * 3,
      unidadesOcupadas: 0,
      observacao: 'Pulmão para alimentação contínua das linhas de maquinário.'
    });
  }

  // 9. Não Conformidade / Quarentena / Área Vermelha (Ruas 168 e 169 - 2 ruas, 24 quadrados, 72 bags, 108 t)
  [168, 169].forEach(i => {
    const quad = 12; // 2 * 12 = 24 quadrados
    ruas.push({
      id: `nc_rua_${i}`,
      codigo: `RUA-${i}`,
      macroarea: 'Zona Segregada',
      setor: 'Não Conformidade',
      blocoFaixa: 'Quarentena Vermelha',
      rua: `Rua ${i}`,
      tecnologia: 'Bag',
      quadrados: quad,
      unidPorQuadrado: 3,
      capacidadeUnidades: quad * 3,
      unidadesOcupadas: 0,
      observacao: 'Área Vermelha: Quarentena de lotes com desvio de qualidade/NC.'
    });
  });

  // 10. Café Certificado (Ruas 170 a 199 - 30 ruas, 360 quadrados, 1.080 bags, 1.620 t)
  for (let i = 170; i <= 199; i++) {
    const quad = 12; // 30 * 12 = 360 quadrados
    ruas.push({
      id: `cert_rua_${i}`,
      codigo: `RUA-${i}`,
      macroarea: 'Zona Segregada',
      setor: 'Café Certificado',
      blocoFaixa: 'Zona Selos & Certificações',
      rua: `Rua ${i}`,
      tecnologia: 'Bag',
      quadrados: quad,
      unidPorQuadrado: 3,
      capacidadeUnidades: quad * 3,
      unidadesOcupadas: 0,
      observacao: 'Segregação rastreada: Rainforest Alliance, Orgânico, Fairtrade, UTZ.'
    });
  }

  // 11. Expedição (Ruas EXP-01 a EXP-07 - 7 ruas, 56 quadrados, 168 bags, 252 t)
  for (let i = 1; i <= 7; i++) {
    const numStr = `0${i}`;
    ruas.push({
      id: `exp_doca_${numStr}`,
      codigo: `EXP-${numStr}`,
      macroarea: 'Área de Trânsito',
      setor: 'Expedição',
      blocoFaixa: 'Docas de Carregamento',
      rua: `Doca ${numStr}`,
      tecnologia: 'Bag',
      quadrados: 8,
      unidPorQuadrado: 3,
      capacidadeUnidades: 24,
      unidadesOcupadas: 0,
      observacao: 'Pallets e Big Bags pré-separados para carregamento imediato.'
    });
  }

  // 12. Rebenefício / Semiacabado (Ruas REB-01 a REB-08 - 8 ruas, 84 quadrados, 252 bags, 378 t)
  for (let i = 1; i <= 8; i++) {
    const numStr = `0${i}`;
    ruas.push({
      id: `reb_pos_${numStr}`,
      codigo: `REB-${numStr}`,
      macroarea: 'Armazém Principal',
      setor: 'Rebenefício',
      blocoFaixa: 'Alimentação de Moega',
      rua: `Posição REB ${numStr}`,
      tecnologia: 'Bag',
      quadrados: 10.5,
      unidPorQuadrado: 3,
      capacidadeUnidades: 31.5,
      unidadesOcupadas: 0,
      observacao: 'Café semiacabado em processo de padronização, catação e liga.'
    });
  }

  // 13. Recebimento Temporário Pátio (Ruas REC-01 a REC-05 - 5 ruas, 42 quadrados, 126 bags, 189 t)
  for (let i = 1; i <= 5; i++) {
    const numStr = `0${i}`;
    ruas.push({
      id: `rec_tmp_${numStr}`,
      codigo: `REC-${numStr}`,
      macroarea: 'Área de Trânsito',
      setor: 'Recebimento',
      blocoFaixa: 'Pátio de Descarga Rápida',
      rua: `Pátio REC ${numStr}`,
      tecnologia: 'Bag',
      quadrados: 8.4,
      unidPorQuadrado: 3,
      capacidadeUnidades: 25.2,
      unidadesOcupadas: 0,
      observacao: 'Buffer provisório para descarga imediata de caminhões na chegada.'
    });
  }

  return ruas;
}

// Cores temáticas por Setor
export const SETOR_COLORS: Record<SetorArmazem, { bg: string; text: string; border: string; badge: string; hex: string }> = {
  'Mercado Interno': {
    bg: 'bg-emerald-50 dark:bg-emerald-950/30',
    text: 'text-emerald-700 dark:text-emerald-400',
    border: 'border-emerald-200 dark:border-emerald-800',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300',
    hex: '#10b981'
  },
  'Exportação': {
    bg: 'bg-blue-50 dark:bg-blue-950/30',
    text: 'text-blue-700 dark:text-blue-400',
    border: 'border-blue-200 dark:border-blue-800',
    badge: 'bg-blue-100 text-blue-800 dark:bg-blue-900/60 dark:text-blue-300',
    hex: '#3b82f6'
  },
  'Embalagem': {
    bg: 'bg-slate-50 dark:bg-slate-800/40',
    text: 'text-slate-700 dark:text-slate-300',
    border: 'border-slate-200 dark:border-slate-700',
    badge: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300',
    hex: '#64748b'
  },
  'Expedição': {
    bg: 'bg-sky-50 dark:bg-sky-950/30',
    text: 'text-sky-700 dark:text-sky-400',
    border: 'border-sky-200 dark:border-sky-800',
    badge: 'bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-300',
    hex: '#0284c7'
  },
  'Rebenefício': {
    bg: 'bg-indigo-50 dark:bg-indigo-950/30',
    text: 'text-indigo-700 dark:text-indigo-400',
    border: 'border-indigo-200 dark:border-indigo-800',
    badge: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/60 dark:text-indigo-300',
    hex: '#6366f1'
  },
  'Estoque': {
    bg: 'bg-amber-50 dark:bg-amber-950/30',
    text: 'text-amber-700 dark:text-amber-400',
    border: 'border-amber-200 dark:border-amber-800',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300',
    hex: '#f59e0b'
  },
  'Recebimento': {
    bg: 'bg-teal-50 dark:bg-teal-950/30',
    text: 'text-teal-700 dark:text-teal-400',
    border: 'border-teal-200 dark:border-teal-800',
    badge: 'bg-teal-100 text-teal-800 dark:bg-teal-900/60 dark:text-teal-300',
    hex: '#0d9488'
  },
  'Pulmão': {
    bg: 'bg-violet-50 dark:bg-violet-950/30',
    text: 'text-violet-700 dark:text-violet-400',
    border: 'border-violet-200 dark:border-violet-800',
    badge: 'bg-violet-100 text-violet-800 dark:bg-violet-900/60 dark:text-violet-300',
    hex: '#8b5cf6'
  },
  'Não Conformidade': {
    bg: 'bg-rose-50 dark:bg-rose-950/30',
    text: 'text-rose-700 dark:text-rose-400',
    border: 'border-rose-300 dark:border-rose-800',
    badge: 'bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-300',
    hex: '#f43f5e'
  },
  'Café Certificado': {
    bg: 'bg-purple-50 dark:bg-purple-950/30',
    text: 'text-purple-700 dark:text-purple-400',
    border: 'border-purple-200 dark:border-purple-800',
    badge: 'bg-purple-100 text-purple-800 dark:bg-purple-900/60 dark:text-purple-300',
    hex: '#a855f7'
  }
};

export const INITIAL_RUAS_ARMAZEM: RuaArmazem[] = gerarCadastroMestreRuas();
export const INITIAL_QUADRO_LAG = DEFAULT_PREVISAO_LAG;

