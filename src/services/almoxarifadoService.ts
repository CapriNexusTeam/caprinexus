// src/services/almoxarifadoService.ts - Serviço Central Firestore do Almoxarifado TALOS

import { db, auth } from './firebaseConfig';
import { 
  AlmoxarifadoItem, 
  AlmoxarifadoMovimentacao, 
  AlmoxarifadoSolicitacao, 
  AlmoxarifadoConfig,
  AlmoxarifadoTipoMovimento,
  AlmoxarifadoStatusItem,
  AlmoxarifadoStatusSolicitacao,
  AlmoxarifadoItemEstoque,
  AlmoxarifadoEntrada,
  AlmoxarifadoSaida,
  AlmoxarifadoAnaliseItem,
  AlmoxarifadoAnaliseGeral,
  AlmoxarifadoConsumoMes,
  AlmoxarifadoClassificacaoConsumo,
  AlmoxarifadoArea,
  AlmoxarifadoCategoria
} from '../types/almoxarifadoTypes';

const COLS = {
  ITENS: 'almoxarifado_itens',
  MOVIMENTACOES: 'almoxarifado_movimentacoes',
  SOLICITACOES: 'almoxarifado_solicitacoes',
  CONFIG: 'almoxarifado_config',
};

const LOCAL_STORAGE_PREFIX = 'talos_almoxarifado_cache_v2_';

/**
 * Converte recursivamente qualquer campo `undefined` para `null`
 * evitando falha de gravação do Firestore ('Unsupported field value: undefined')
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

export const DEFAULT_ALMOXARIFADO_CONFIG: AlmoxarifadoConfig = {
  unidades: ['UN', 'KG', 'M', 'CX', 'PAR', 'LT', 'PCT', 'ROL', 'JOGO', 'BARRA'],
  categorias: [
    { id: 'cat-epi', nome: 'EPI e Proteção', prefixo: 'EPI', descricao: 'Equipamentos de Proteção Individual e Segurança' },
    { id: 'cat-pec', nome: 'Peças e Mecânica', prefixo: 'PEC', descricao: 'Rolamentos, correias, engrenagens e peças de reposição' },
    { id: 'cat-ele', nome: 'Elétrica e Automação', prefixo: 'ELE', descricao: 'Disjuntores, cabos, sensores, contatores' },
    { id: 'cat-hid', nome: 'Hidráulica e Pneumática', prefixo: 'HID', descricao: 'Válvulas, conexões, mangueiras, cilindros' },
    { id: 'cat-fer', nome: 'Ferramental', prefixo: 'FER', descricao: 'Ferramentas manuais, chaves, ferramentas elétricas' },
    { id: 'cat-emb', nome: 'Embalagens e Logística', prefixo: 'EMB', descricao: 'Sacos de café, fitas, filme stretch, paletes' },
    { id: 'cat-lim', nome: 'Higiene e Limpeza', prefixo: 'LIM', descricao: 'Produtos de sanitização e limpeza industrial' },
    { id: 'cat-mat', nome: 'Materiais Gerais', prefixo: 'MAT', descricao: 'Insumos gerais de manutenção e consumo' },
  ],
  setores: [
    'Manutenção Mecânica',
    'Manutenção Elétrica',
    'Produção - Rebenefício Linha 1',
    'Produção - Rebenefício Linha 2',
    'Produção - Repasse e Ensaios',
    'Armazém / Pátio (LAG)',
    'Recebimento de Café',
    'Expedição e Paletização',
    'Qualidade e Laboratório',
    'Segurança do Trabalho (SESMT)',
    'Administrativo / TI'
  ],
  fornecedores: [
    'Delta EPI Distribuidora Ltda',
    'TecnoPeças Industriais S/A',
    'Master Ferramentas & Equipamentos',
    'Global Embalagens e Fitas',
    'BioClean Produtos Químicos',
    'EletroSul Componentes Elétricos',
    'HidroForte Conexões e Válvulas',
    'SulMineira Comercial de Suprimentos'
  ],
  responsaveis: [
    'Carlos Eduardo (Almoxarife Líder)',
    'Wilian Rodrigues (Gestor)',
    'Gustavo Santos (Mecânico Líder)',
    'Lucas Mendes (Almoxarife Assistente)'
  ],
  solicitantes: [
    'Gustavo Santos (Mecânico)',
    'Wilian Rodrigues (Gestor)',
    'Antônio Carlos (Operador Linha 1)',
    'Diego Ferreira (Eletricista)',
    'Fernanda Costa (Qualidade)'
  ],
  regrasEstoqueMinimo: [
    { precoMax: 20, estMinSugerido: 50, label: 'Baixo Custo (Até R$ 20)' },
    { precoMax: 100, estMinSugerido: 20, label: 'Médio Custo (R$ 20 a R$ 100)' },
    { precoMax: 500, estMinSugerido: 10, label: 'Alto Custo (R$ 100 a R$ 500)' },
    { precoMax: 999999, estMinSugerido: 3, label: 'Crítico / Muito Alto (Acima R$ 500)' },
  ],
  sequenciaisPorPrefixo: {
    EPI: 1,
    PEC: 1,
    ELE: 1,
    HID: 1,
    FER: 1,
    EMB: 1,
    LIM: 1,
    MAT: 1
  },
  diasMargemSeguranca: 15,
  diasCoberturaEstoque: 30,
  diasPeriodoAnalise: 90,
  alertaEstoqueMinimo: true,
  bloquearSaldoNegativo: true,
  exigirOsEmSaida: false,
};

export const DEFAULT_ALMOXARIFADO_ITENS: AlmoxarifadoItem[] = [
  {
    id: 'item_PEC-001',
    codigo: 'PEC-001',
    descricao: 'Rolamento Autocompensador de Rolos 22216 EK',
    categoria: 'Peças e Mecânica',
    subcategoria: 'Mecânica Pesada',
    unidade: 'UN',
    estoqueAtual: 10,
    quantidade: 10,
    estoqueMinimo: 4,
    estoqueMaximo: 20,
    localizacao: 'Prateleira M-02 / Gaveteiro 04',
    fornecedorPadrao: 'TecnoPeças Industriais S/A',
    custoUnitario: 850,
    custoMedio: 850,
    precoUnitario: 850,
    precoMedio: 850,
    status: 'NORMAL',
    caNumero: null,
    caValidade: null,
    lote: 'L-2026-081',
    dataValidade: null,
    equipamentosCompativeis: ['Elevador de Canecas 01', 'Descascador Linha 1'],
    observacoes: 'Item de alto impacto financeiro (Classe A). Reposição crítica.',
    criadoEm: '2026-09-25T12:00:00.000Z',
    atualizadoEm: '2026-09-25T12:00:00.000Z',
    atualizadoPor: 'Wilian Rodrigues (Gestor)',
  },
  {
    id: 'item_ELE-001',
    codigo: 'ELE-001',
    descricao: 'Contator Tripolar 32A 220V TeSys Schneider',
    categoria: 'Elétrica e Automação',
    subcategoria: 'Painéis e CCM',
    unidade: 'UN',
    estoqueAtual: 8,
    quantidade: 8,
    estoqueMinimo: 3,
    estoqueMaximo: 15,
    localizacao: 'Prateleira E-01 / Gaveteiro 02',
    fornecedorPadrao: 'EletroSul Componentes Elétricos',
    custoUnitario: 220,
    custoMedio: 220,
    precoUnitario: 220,
    precoMedio: 220,
    status: 'NORMAL',
    caNumero: null,
    caValidade: null,
    lote: 'L-2026-E12',
    dataValidade: null,
    equipamentosCompativeis: ['Painel CCM Central', 'Mesa Densimétrica 02'],
    observacoes: 'Componente elétrico intermediário (Classe B).',
    criadoEm: '2026-09-25T12:00:00.000Z',
    atualizadoEm: '2026-09-25T12:00:00.000Z',
    atualizadoPor: 'Wilian Rodrigues (Gestor)',
  },
  {
    id: 'item_EPI-001',
    codigo: 'EPI-001',
    descricao: 'Luva de Vaqueta Mista Cano Curto com Reforço Palmar',
    categoria: 'EPI e Proteção',
    subcategoria: 'Proteção Manual',
    unidade: 'PAR',
    estoqueAtual: 25,
    quantidade: 25,
    estoqueMinimo: 10,
    estoqueMaximo: 50,
    localizacao: 'Armário EPI-A / Prateleira 01',
    fornecedorPadrao: 'Delta EPI Distribuidora Ltda',
    custoUnitario: 26,
    custoMedio: 26,
    precoUnitario: 26,
    precoMedio: 26,
    status: 'NORMAL',
    caNumero: '15432',
    caValidade: '2027-12-31',
    lote: 'L-2026-V88',
    dataValidade: '2028-12-31',
    equipamentosCompativeis: [],
    observacoes: 'Item de giro contínuo e baixo custo unitário (Classe C). C.A regularizado.',
    criadoEm: '2026-09-25T12:00:00.000Z',
    atualizadoEm: '2026-09-25T12:00:00.000Z',
    atualizadoPor: 'Wilian Rodrigues (Gestor)',
  }
];

/**
 * Normaliza a lista de categorias do Almoxarifado para garantir
 * consistência total entre `config.categorias` e `config.categoriasLista`
 * sem descartar prefixos, IDs ou metadados de categorias legadas.
 */
export function normalizarCategoriasAlmoxarifado(rawConfig: Partial<AlmoxarifadoConfig>): AlmoxarifadoCategoria[] {
  const mapPorNome = new Map<string, AlmoxarifadoCategoria>();

  // 1. Incorpora categorias padrão homologadas
  (DEFAULT_ALMOXARIFADO_CONFIG.categorias as AlmoxarifadoCategoria[]).forEach(cat => {
    mapPorNome.set(cat.nome.trim().toLowerCase(), { ...cat });
  });

  // 2. Incorpora `categoriasLista` se existir
  if (Array.isArray(rawConfig.categoriasLista)) {
    rawConfig.categoriasLista.forEach(cat => {
      if (!cat || !cat.nome) return;
      const key = cat.nome.trim().toLowerCase();
      const existing = mapPorNome.get(key);
      mapPorNome.set(key, {
        id: cat.id || existing?.id || `cat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        nome: cat.nome.trim(),
        prefixo: (cat.prefixo || existing?.prefixo || cat.nome.slice(0, 3)).trim().toUpperCase(),
        descricao: cat.descricao || existing?.descricao || ''
      });
    });
  }

  // 3. Incorpora `categorias` legadas (podem ser strings ou objetos)
  if (Array.isArray(rawConfig.categorias)) {
    rawConfig.categorias.forEach((item: any) => {
      if (!item) return;
      if (typeof item === 'string') {
        const key = item.trim().toLowerCase();
        if (!mapPorNome.has(key)) {
          mapPorNome.set(key, {
            id: `cat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            nome: item.trim(),
            prefixo: item.slice(0, 3).toUpperCase(),
            descricao: ''
          });
        }
      } else if (typeof item === 'object' && item.nome) {
        const key = item.nome.trim().toLowerCase();
        const existing = mapPorNome.get(key);
        mapPorNome.set(key, {
          id: item.id || existing?.id || `cat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          nome: item.nome.trim(),
          prefixo: (item.prefixo || existing?.prefixo || item.nome.slice(0, 3)).trim().toUpperCase(),
          descricao: item.descricao || existing?.descricao || ''
        });
      }
    });
  }

  return Array.from(mapPorNome.values());
}

export const DEFAULT_ALMOXARIFADO_MOVIMENTACOES: AlmoxarifadoMovimentacao[] = [
  {
    id: 'mov_ent_pec001',
    itemId: 'item_PEC-001',
    codigo: 'PEC-001',
    codigoItem: 'PEC-001',
    descricao: 'Rolamento Autocompensador de Rolos 22216 EK',
    descricaoItem: 'Rolamento Autocompensador de Rolos 22216 EK',
    tipo: 'ENTRADA',
    quantidade: 10,
    saldoAnterior: 0,
    saldoNovo: 10,
    saldoResultante: 10,
    custoUnitario: 850,
    precoUnitario: 850,
    valorTotal: 8500,
    usuario: 'Wilian Rodrigues (Gestor)',
    usuarioNome: 'Wilian Rodrigues (Gestor)',
    fornecedor: 'TecnoPeças Industriais S/A',
    motivo: 'Saldo de Implantação / Estoque Inicial',
    documento: 'NF-e 04821',
    data: '2026-09-25',
    dataHora: '2026-09-25T12:00:00.000Z'
  },
  {
    id: 'mov_ent_ele001',
    itemId: 'item_ELE-001',
    codigo: 'ELE-001',
    codigoItem: 'ELE-001',
    descricao: 'Contator Tripolar 32A 220V TeSys Schneider',
    descricaoItem: 'Contator Tripolar 32A 220V TeSys Schneider',
    tipo: 'ENTRADA',
    quantidade: 8,
    saldoAnterior: 0,
    saldoNovo: 8,
    saldoResultante: 8,
    custoUnitario: 220,
    precoUnitario: 220,
    valorTotal: 1760,
    usuario: 'Wilian Rodrigues (Gestor)',
    usuarioNome: 'Wilian Rodrigues (Gestor)',
    fornecedor: 'EletroSul Componentes Elétricos',
    motivo: 'Saldo de Implantação / Estoque Inicial',
    documento: 'NF-e 11942',
    data: '2026-09-25',
    dataHora: '2026-09-25T12:05:00.000Z'
  },
  {
    id: 'mov_ent_epi001',
    itemId: 'item_EPI-001',
    codigo: 'EPI-001',
    codigoItem: 'EPI-001',
    descricao: 'Luva de Vaqueta Mista Cano Curto com Reforço Palmar',
    descricaoItem: 'Luva de Vaqueta Mista Cano Curto com Reforço Palmar',
    tipo: 'ENTRADA',
    quantidade: 25,
    saldoAnterior: 0,
    saldoNovo: 25,
    saldoResultante: 25,
    custoUnitario: 26,
    precoUnitario: 26,
    valorTotal: 650,
    usuario: 'Wilian Rodrigues (Gestor)',
    usuarioNome: 'Wilian Rodrigues (Gestor)',
    fornecedor: 'Delta EPI Distribuidora Ltda',
    motivo: 'Saldo de Implantação / Estoque Inicial',
    documento: 'NF-e 88310',
    data: '2026-09-25',
    dataHora: '2026-09-25T12:10:00.000Z'
  }
];

export function calcularStatusEstoque(estoqueAtual: number, estoqueMinimo: number, _estoqueMaximo?: number): AlmoxarifadoStatusItem {
  if (estoqueAtual <= 0) return 'SEM_ESTOQUE';
  if (estoqueMinimo > 0 && estoqueAtual < estoqueMinimo) return 'ABAIXO_MINIMO';
  if (estoqueMinimo > 0 && estoqueAtual === estoqueMinimo) return 'ESTOQUE_BAIXO';
  return 'NORMAL';
}

export function getPrefixoPorCategoria(categoria: string, categoriasConfig: any[] = []): string {
  if (!categoria) return 'MAT';
  const cat = categoriasConfig.find(c => (c.nome || '').toLowerCase() === categoria.toLowerCase() || (c.id || '').toLowerCase() === categoria.toLowerCase());
  if (cat && cat.prefixo) return cat.prefixo;
  const map: Record<string, string> = {
    'EPI': 'EPI',
    'PEÇAS': 'PEC',
    'PECAS': 'PEC',
    'ELÉTRICA': 'ELE',
    'ELETRICA': 'ELE',
    'HIDRÁULICA': 'HID',
    'HIDRAULICA': 'HID',
    'FERRAMENTAS': 'FER',
    'FERRAMENTAL': 'FER',
    'EMBALAGENS': 'EMB',
    'LIMPEZA': 'LIM',
    'MATERIAIS': 'MAT'
  };
  const upper = categoria.toUpperCase();
  for (const [key, prefix] of Object.entries(map)) {
    if (upper.includes(key)) return prefix;
  }
  return 'MAT';
}

export interface SaldoEstornavelResult {
  quantidadeOriginal: number;
  quantidadeEstornada: number;
  saldoEstornavel: number;
  isEstornadoTotal: boolean;
  estornosVinculados: AlmoxarifadoMovimentacao[];
  motivoEstornoHistorico?: string;
  isAmbiguo?: boolean;
}

/**
 * Normaliza referências a números de O.S. (extrai apenas os dígitos para comparação segura)
 * Ex: '10' -> '10', 'OS-0010' -> '10', 'O.S. #10' -> '10'
 */
export function normalizarNumeroOs(valor: string | number | undefined | null): string {
  if (valor === undefined || valor === null) return '';
  const str = String(valor).trim();
  const digits = str.replace(/\D/g, '');
  if (!digits) return '';
  const parsed = parseInt(digits, 10);
  return isNaN(parsed) ? '' : String(parsed);
}

/**
 * Verifica se duas movimentações ou referências correspondem à mesma peça no Almoxarifado.
 * Compara por itemId ou por código normalizado (case-insensitive e sem espaços).
 */
export function isMesmaPeca(
  a?: { itemId?: string; codigo?: string; codigoItem?: string } | null,
  b?: { itemId?: string; codigo?: string; codigoItem?: string } | null
): boolean {
  if (!a || !b) return false;
  if (a.itemId && b.itemId && a.itemId === b.itemId) return true;
  const codA = (a.codigo || a.codigoItem || '').trim().toUpperCase();
  const codB = (b.codigo || b.codigoItem || '').trim().toUpperCase();
  if (codA && codB && codA === codB) return true;
  return false;
}

/**
 * Identifica com precisão se uma movimentação de entrada é um estorno ou devolução ao estoque.
 * Considera:
 * - subtipo === 'DEVOLUCAO_PARCIAL'
 * - presença de movimentoOrigemId
 * - palavras-chave inequívocas de estorno/devolução no motivo ou observações
 */
export function isMovimentacaoEstornoOuDevolucao(m: AlmoxarifadoMovimentacao): boolean {
  if (m.tipo !== 'ENTRADA') return false;
  if (m.subtipo === 'DEVOLUCAO_PARCIAL') return true;
  if (m.movimentoOrigemId) return true;
  const texto = `${m.motivo || ''} ${m.observacao || ''} ${m.observacoes || ''}`;
  return /\b(estorno|estornad[oa]|devolu[cç][aã]o|devolvid[oa])\b/i.test(texto);
}

/**
 * Calcula com reconciliação autoritativa o saldo estornável de uma saída no Almoxarifado.
 * Suporta:
 * 1. Novas devoluções parciais (vinculadas por movimentoOrigemId ou estornosIds).
 * 2. Estornos históricos/anteriores (por cancelamento de O.S., remoção de item na O.S., redução de quantidade ou exclusão).
 * 3. Registros antigos onde `quantidadeEstornada` não estava gravada no Firestore.
 * 4. Múltiplas saídas da mesma peça na mesma O.S. sem associação incorreta nem duplicação de saldo.
 */
export function calcularSaldoEstornavelSaida(
  saida: AlmoxarifadoMovimentacao,
  todasMovimentacoes: AlmoxarifadoMovimentacao[] = []
): SaldoEstornavelResult {
  if (saida.tipo !== 'SAIDA') {
    return {
      quantidadeOriginal: 0,
      quantidadeEstornada: 0,
      saldoEstornavel: 0,
      isEstornadoTotal: true,
      estornosVinculados: []
    };
  }

  const qtdOriginal = Math.abs(Number(saida.quantidade || 0));
  const todas = todasMovimentacoes || [];

  // Filtra todas as entradas de estorno da mesma peça no catálogo
  const estornosCandidatos = todas.filter(m => 
    isMovimentacaoEstornoOuDevolucao(m) && isMesmaPeca(m, saida)
  );

  const estornosVinculados: AlmoxarifadoMovimentacao[] = [];
  let totalEstornado = 0;
  let motivoHistorico = '';

  // 1. VÍNCULO DIRETO E EXPLÍCITO (Nível 1 - 100% determinístico)
  const estornosDiretos = estornosCandidatos.filter(e => 
    e.movimentoOrigemId === saida.id ||
    (saida.estornosIds && saida.estornosIds.includes(e.id)) ||
    (e.motivo && e.motivo.includes(saida.id)) ||
    (e.observacao && e.observacao.includes(saida.id))
  );

  for (const ed of estornosDiretos) {
    if (!estornosVinculados.some(ev => ev.id === ed.id)) {
      estornosVinculados.push(ed);
      totalEstornado += Math.abs(Number(ed.quantidade || 0));
      if (!motivoHistorico) motivoHistorico = ed.motivo || '';
    }
  }

  // 2. RECONCILIAÇÃO COM ESTORNOS HISTÓRICOS POR O.S. (Nível 2)
  const normOsSaida = normalizarNumeroOs(saida.numeroOs);
  if (normOsSaida) {
    // Todas as saídas da mesma peça na mesma O.S.
    const saidasDaMesmaOsEPeca = todas
      .filter(m => m.tipo === 'SAIDA' && isMesmaPeca(m, saida) && normalizarNumeroOs(m.numeroOs) === normOsSaida)
      .sort((a, b) => new Date(a.dataHora || a.data || 0).getTime() - new Date(b.dataHora || b.data || 0).getTime() || a.id.localeCompare(b.id));

    // Estornos legados da mesma O.S. que não possuem vínculo direto a outra saída
    const estornosLegadosDaOs = estornosCandidatos.filter(e => {
      // Se já está vinculado a OUTRA saída via movimentoOrigemId direto, não pertence a esta
      if (e.movimentoOrigemId && e.movimentoOrigemId !== saida.id) return false;
      if (estornosVinculados.some(ev => ev.id === e.id)) return false;

      const normOsEntrada = normalizarNumeroOs(e.numeroOs);
      if (normOsEntrada && normOsEntrada === normOsSaida) return true;

      const texto = `${e.motivo || ''} ${e.observacao || ''}`;
      const osRegex = new RegExp(`(?:O\\.?S\\.?|ordem(?:\\s+de\\s+servi[cç]o)?)\\s*(?:#|n[ºo]?\\s*)?0*${normOsSaida}\\b`, 'i');
      return osRegex.test(texto);
    });

    // Se houver estorno por cancelamento ou exclusão integral da O.S.:
    // A O.S. inteira foi cancelada/excluída, portanto todas as suas saídas foram estornadas integralmente
    const estornoCancelamento = estornosLegadosDaOs.find(e => 
      /\b(cancelamento|exclus[aã]o)\b/i.test(`${e.motivo || ''} ${e.observacao || ''}`)
    );

    if (estornoCancelamento) {
      totalEstornado = qtdOriginal;
      if (!estornosVinculados.some(ev => ev.id === estornoCancelamento.id)) {
        estornosVinculados.push(estornoCancelamento);
      }
      motivoHistorico = estornoCancelamento.motivo || `Estorno por cancelamento da O.S #${normOsSaida}`;
    } else if (saidasDaMesmaOsEPeca.length === 1) {
      // Caso NÃO AMBÍGUO (ex: O.S. 10 e O.S. 11):
      // Existe apenas UMA saída daquela peça na O.S.
      // Todos os estornos daquela peça e O.S. pertencem a essa saída!
      for (const el of estornosLegadosDaOs) {
        // Se já existe estorno direto oficial (movimentoOrigemId === saida.id) e o estorno legado
        // decorre de redução de quantidade na O.S, ignora a duplicidade reflexa
        const isReducaoOs = /\b(redu[cç][aã]o\s+de\s+quantidade)\b/i.test(`${el.motivo || ''} ${el.observacao || ''}`);
        if (isReducaoOs && estornosDiretos.length > 0) {
          continue;
        }

        if (!estornosVinculados.some(ev => ev.id === el.id)) {
          estornosVinculados.push(el);
          totalEstornado += Math.abs(Number(el.quantidade || 0));
          if (!motivoHistorico) motivoHistorico = el.motivo || '';
        }
      }
    } else if (saidasDaMesmaOsEPeca.length > 1 && estornosLegadosDaOs.length > 0) {
      // Caso de MÚLTIPLAS saídas da mesma peça na mesma O.S.:
      // Reconciliação sem ambiguidade:
      // Aloca os estornos legados às saídas em ordem cronológica (FIFO)
      // garantindo que a soma dos estornos alocados nunca ultrapasse os estornos reais da O.S.
      let saldoEstornoRestante = estornosLegadosDaOs.reduce((acc, curr) => acc + Math.abs(Number(curr.quantidade || 0)), 0);

      for (const s of saidasDaMesmaOsEPeca) {
        const sQtd = Math.abs(Number(s.quantidade || 0));
        const jaEstornadoDireto = estornosCandidatos
          .filter(e => e.movimentoOrigemId === s.id || (s.estornosIds && s.estornosIds.includes(e.id)))
          .reduce((acc, curr) => acc + Math.abs(Number(curr.quantidade || 0)), 0);

        const necessitaEstorno = Math.max(0, sQtd - jaEstornadoDireto);
        const alocadoParaEsta = Math.min(necessitaEstorno, saldoEstornoRestante);
        saldoEstornoRestante -= alocadoParaEsta;

        if (s.id === saida.id) {
          totalEstornado += alocadoParaEsta;
          for (const el of estornosLegadosDaOs) {
            if (!estornosVinculados.some(ev => ev.id === el.id)) {
              estornosVinculados.push(el);
              if (!motivoHistorico) motivoHistorico = el.motivo || '';
            }
          }
          break;
        }
      }
    }
  }

  // 3. Respeitar também `quantidadeEstornada` já gravada no próprio documento de saída (se maior)
  if (saida.quantidadeEstornada && Number(saida.quantidadeEstornada) > 0) {
    totalEstornado = Math.max(totalEstornado, Number(saida.quantidadeEstornada));
  }

  // 4. Limitar o estorno à quantidade original da saída
  const quantidadeEstornadaFinal = Math.min(qtdOriginal, Math.max(0, totalEstornado));
  const saldoEstornavelFinal = Math.max(0, qtdOriginal - quantidadeEstornadaFinal);

  return {
    quantidadeOriginal: qtdOriginal,
    quantidadeEstornada: quantidadeEstornadaFinal,
    saldoEstornavel: saldoEstornavelFinal,
    isEstornadoTotal: saldoEstornavelFinal <= 0,
    estornosVinculados,
    motivoEstornoHistorico: motivoHistorico
  };
}

class AlmoxarifadoService {
  private itens: AlmoxarifadoItem[] = [];
  private movimentacoes: AlmoxarifadoMovimentacao[] = [];
  private solicitacoes: AlmoxarifadoSolicitacao[] = [];
  private config: AlmoxarifadoConfig = DEFAULT_ALMOXARIFADO_CONFIG;
  private listeners: Set<() => void> = new Set();
  private estornoLocks: Set<string> = new Set();
  private isInitialized = false;
  private unsubs: (() => void)[] = [];

  constructor() {
    if (typeof window !== 'undefined') {
      this.loadFromCache();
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
        this.itens = [];
        this.movimentacoes = [];
        this.solicitacoes = [];
        this.config = DEFAULT_ALMOXARIFADO_CONFIG;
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

  public async init(): Promise<void> {
    this.initRealtimeFirestore();
  }

  public async seedDefaultItemsIfEmpty(): Promise<void> {
    try {
      const snap = await db.collection(COLS.ITENS).get();
      if (snap.empty) {
        console.log('[AlmoxarifadoService] Cadastrando 3 itens homologados para Curva ABC...');
        const batch = db.batch();
        for (const item of DEFAULT_ALMOXARIFADO_ITENS) {
          batch.set(db.collection(COLS.ITENS).doc(item.id), sanitizeFirestoreDoc(item), { merge: true });
        }
        for (const mov of DEFAULT_ALMOXARIFADO_MOVIMENTACOES) {
          batch.set(db.collection(COLS.MOVIMENTACOES).doc(mov.id), sanitizeFirestoreDoc(mov), { merge: true });
        }
        await batch.commit();
        this.itens = [...DEFAULT_ALMOXARIFADO_ITENS];
        this.movimentacoes = [...DEFAULT_ALMOXARIFADO_MOVIMENTACOES];
        this.saveToCache();
        this.notify();
      }
    } catch (err) {
      console.warn('[AlmoxarifadoService] Erro ao cadastrar 3 itens de exemplo:', err);
    }
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach(cb => {
      try { cb(); } catch (err) { console.error('[AlmoxarifadoService] Erro em listener:', err); }
    });
  }

  private loadFromCache() {
    try {
      const cachedItens = localStorage.getItem(LOCAL_STORAGE_PREFIX + 'itens');
      const cachedMovs = localStorage.getItem(LOCAL_STORAGE_PREFIX + 'movimentacoes');
      const cachedSols = localStorage.getItem(LOCAL_STORAGE_PREFIX + 'solicitacoes');
      const cachedConfig = localStorage.getItem(LOCAL_STORAGE_PREFIX + 'config');

      if (cachedItens) {
        const parsed = JSON.parse(cachedItens);
        if (Array.isArray(parsed)) this.itens = parsed.filter((i: any) => i?.status !== 'EXCLUIDO');
      }
      if (cachedMovs) {
        const parsed = JSON.parse(cachedMovs);
        if (Array.isArray(parsed)) this.movimentacoes = parsed.filter((m: any) => m?.statusEstorno !== 'EXCLUIDO_LOGICO');
      }
      if (cachedSols) {
        const parsed = JSON.parse(cachedSols);
        if (Array.isArray(parsed)) this.solicitacoes = parsed;
      }
      if (cachedConfig) this.config = { ...DEFAULT_ALMOXARIFADO_CONFIG, ...JSON.parse(cachedConfig) };
    } catch (_) {}
  }

  private saveToCache() {
    try {
      localStorage.setItem(LOCAL_STORAGE_PREFIX + 'itens', JSON.stringify(this.itens));
      localStorage.setItem(LOCAL_STORAGE_PREFIX + 'movimentacoes', JSON.stringify(this.movimentacoes));
      localStorage.setItem(LOCAL_STORAGE_PREFIX + 'solicitacoes', JSON.stringify(this.solicitacoes));
      localStorage.setItem(LOCAL_STORAGE_PREFIX + 'config', JSON.stringify(this.config));
    } catch (_) {}
  }

  private initRealtimeFirestore() {
    if (this.isInitialized) return;
    this.isInitialized = true;

    try {
      // 1. Catálogo de Itens
      const unsubItens = db.collection(COLS.ITENS).onSnapshot(snap => {
        if (snap.empty) {
          this.itens = [];
        } else {
          const loaded = snap.docs
            .filter(doc => doc.data()?.status !== 'EXCLUIDO')
            .map(doc => {
            const data = doc.data();
            const estoque = Number(data.estoqueAtual ?? data.quantidade ?? 0);
            const cMedio = Number(data.custoMedio ?? data.precoMedio ?? 0);
            const cUnit = Number(data.custoUnitario ?? data.precoUnitario ?? 0);
            return {
              id: doc.id,
              ...data,
              area: (data.area as AlmoxarifadoArea) || 'armazem',
              estoqueAtual: estoque,
              quantidade: estoque,
              custoMedio: cMedio,
              precoMedio: cMedio,
              custoUnitario: cUnit,
              precoUnitario: cUnit,
              fornecedor: data.fornecedorPadrao || data.fornecedor,
              ca: data.caNumero || data.ca,
            } as AlmoxarifadoItem;
          });

          this.itens = loaded;
        }
        this.saveToCache();
        this.notify();
      }, err => console.warn('[AlmoxarifadoService] Itens offline/sync:', err));

      this.unsubs.push(unsubItens);

      // 2. Movimentações Transacionais
      const unsubMovs = db.collection(COLS.MOVIMENTACOES).orderBy('dataHora', 'desc').onSnapshot(snap => {
        const seenIds = new Set<string>();
        const uniqueMovs: AlmoxarifadoMovimentacao[] = [];

        snap.docs.forEach(doc => {
          if (seenIds.has(doc.id)) return;
          seenIds.add(doc.id);
          const data = doc.data();
          if (data?.statusEstorno === 'EXCLUIDO_LOGICO') return;
          const sRes = Number(data.saldoResultante ?? data.saldoNovo ?? 0);
          const cUnit = Number(data.custoUnitario ?? data.precoUnitario ?? 0);
          uniqueMovs.push({
            id: doc.id,
            ...data,
            area: (data.area as AlmoxarifadoArea) || 'armazem',
            codigoItem: data.codigo || data.codigoItem,
            descricaoItem: data.descricao || data.descricaoItem,
            saldoNovo: sRes,
            saldoResultante: sRes,
            precoUnitario: cUnit,
            custoUnitario: cUnit,
            usuarioNome: data.usuario || data.usuarioNome || data.responsavel,
            responsavel: data.usuario || data.responsavel,
            observacoes: data.observacao || data.observacoes,
            data: data.data || data.dataHora?.split('T')[0] || new Date().toISOString().split('T')[0],
          } as AlmoxarifadoMovimentacao);
        });

        this.movimentacoes = uniqueMovs;
        this.saveToCache();
        this.notify();
      }, err => console.warn('[AlmoxarifadoService] Movimentações offline/sync:', err));

      this.unsubs.push(unsubMovs);

      // 3. Solicitações
      const unsubSols = db.collection(COLS.SOLICITACOES).orderBy('dataHora', 'desc').onSnapshot(snap => {
        this.solicitacoes = snap.docs.map(doc => {
          const data = doc.data();
          return {
            id: doc.id,
            ...data,
            data: data.data || data.dataHora?.split('T')[0] || new Date().toISOString().split('T')[0],
            justificativa: data.justificativa || data.observacoes,
          } as AlmoxarifadoSolicitacao;
        });
        this.saveToCache();
        this.notify();
      }, err => console.warn('[AlmoxarifadoService] Solicitações offline/sync:', err));
      this.unsubs.push(unsubSols);

      // 4. Configuração
      const unsubCfg = db.collection(COLS.CONFIG).doc('global').onSnapshot(doc => {
        if (doc.exists) {
          this.config = { ...DEFAULT_ALMOXARIFADO_CONFIG, ...(doc.data() as AlmoxarifadoConfig) };
          this.saveToCache();
          this.notify();
        }
      }, err => console.warn('[AlmoxarifadoService] Config offline/sync:', err));
      this.unsubs.push(unsubCfg);

    } catch (err) {
      console.warn('[AlmoxarifadoService] Erro ao iniciar listeners Firestore:', err);
    }
  }

  // --- CONSULTAS ---

  public getItens(area?: AlmoxarifadoArea): AlmoxarifadoItem[] {
    if (!area) return [...this.itens];
    return this.itens.filter(i => (i.area || 'armazem') === area);
  }

  public getItem(idOrCode: string, area?: AlmoxarifadoArea): AlmoxarifadoItem | undefined {
    const clean = idOrCode.trim().toLowerCase();
    return this.itens.find(i => {
      const matchIdOrCode = i.id.toLowerCase() === clean || i.codigo.toLowerCase() === clean;
      if (!matchIdOrCode) return false;
      if (area) return (i.area || 'armazem') === area;
      return true;
    });
  }

  public getMovimentacoes(area?: AlmoxarifadoArea): AlmoxarifadoMovimentacao[] {
    if (!area) return [...this.movimentacoes];
    return this.movimentacoes.filter(m => (m.area || 'armazem') === area);
  }

  public getMovimentacoesByItem(idOrCode: string, area?: AlmoxarifadoArea): AlmoxarifadoMovimentacao[] {
    const item = this.getItem(idOrCode, area);
    if (!item) return [];
    return this.movimentacoes.filter(m => {
      const match = m.itemId === item.id || m.codigo === item.codigo;
      if (!match) return false;
      if (area) return (m.area || 'armazem') === area;
      return true;
    });
  }

  public getMovimentacoesByOs(numeroOs: string | number): AlmoxarifadoMovimentacao[] {
    const osStr = String(numeroOs).trim();
    // Somente Almoxarifado do Armazém se vincula a Ordens de Serviço
    return this.movimentacoes.filter(m => (m.area || 'armazem') === 'armazem' && String(m.numeroOs || '').trim() === osStr);
  }

  public getSolicitacoes(area?: AlmoxarifadoArea): AlmoxarifadoSolicitacao[] {
    // Se no futuro houver área em solicitações, filtramos aqui; por padrão retorna todas ou armazém
    return [...this.solicitacoes];
  }

  public getConfig(): AlmoxarifadoConfig {
    return { ...this.config };
  }

  // --- CRUD DE ITENS ---

  public async saveItem(itemData: Partial<AlmoxarifadoItem> & { codigo: string; descricao: string }, area: AlmoxarifadoArea = 'armazem'): Promise<AlmoxarifadoItem> {
    const now = new Date().toISOString();
    const codigoUpper = itemData.codigo.trim().toUpperCase();
    const targetArea: AlmoxarifadoArea = itemData.area || area || 'armazem';
    const id = itemData.id || `item_${targetArea}_${codigoUpper}`;

    const existingItem = this.itens.find(i => i.id === id || (i.codigo.toUpperCase() === codigoUpper && (i.area || 'armazem') === targetArea));
    const isEditing = Boolean(existingItem || itemData.id);

    // Se estiver editando um item já cadastrado, preserva rigorosamente saldo físico e custos calculados
    const estoqueAtual = isEditing && existingItem 
      ? Number(existingItem.estoqueAtual ?? existingItem.quantidade ?? 0)
      : Number(itemData.estoqueAtual ?? 0);
    const estoqueMinimo = Number(itemData.estoqueMinimo ?? (existingItem?.estoqueMinimo || 0));
    const custoUnitario = isEditing && existingItem && (itemData.custoUnitario === undefined || itemData.custoUnitario === null)
      ? Number(existingItem.custoUnitario ?? 0)
      : Number(itemData.custoUnitario ?? 0);
    const custoMedio = isEditing && existingItem
      ? Number(existingItem.custoMedio ?? existingItem.precoMedio ?? custoUnitario)
      : Number(itemData.custoMedio ?? custoUnitario);

    const status = calcularStatusEstoque(estoqueAtual, estoqueMinimo);

    const itemFinal: AlmoxarifadoItem = {
      id,
      area: targetArea,
      codigo: codigoUpper,
      descricao: itemData.descricao.trim(),
      categoria: itemData.categoria || existingItem?.categoria || 'Geral',
      subcategoria: itemData.subcategoria || existingItem?.subcategoria || '',
      unidade: itemData.unidade || existingItem?.unidade || 'UN',
      estoqueAtual,
      estoqueMinimo,
      estoqueMaximo: (itemData.estoqueMaximo !== undefined && itemData.estoqueMaximo !== null && (itemData.estoqueMaximo as any) !== '') 
        ? Number(itemData.estoqueMaximo) 
        : (existingItem?.estoqueMaximo ?? null),
      localizacao: itemData.localizacao || existingItem?.localizacao || (targetArea === 'embalagem' ? 'Almoxarifado Embalagem' : targetArea === 'administrativo' ? 'Almoxarifado Administrativo' : 'Almoxarifado Geral'),
      fornecedorPadrao: itemData.fornecedorPadrao || existingItem?.fornecedorPadrao || null,
      custoUnitario,
      custoMedio,
      status,
      caNumero: itemData.caNumero || existingItem?.caNumero || null,
      caValidade: itemData.caValidade || existingItem?.caValidade || null,
      lote: itemData.lote || existingItem?.lote || null,
      dataValidade: itemData.dataValidade || (itemData as any).validade || existingItem?.dataValidade || null,
      equipamentosCompativeis: Array.isArray(itemData.equipamentosCompativeis) 
        ? itemData.equipamentosCompativeis 
        : (existingItem?.equipamentosCompativeis || []),
      observacoes: itemData.observacoes !== undefined ? itemData.observacoes : (existingItem?.observacoes || null),
      criadoEm: itemData.criadoEm || existingItem?.criadoEm || now,
      atualizadoEm: now,
      atualizadoPor: itemData.atualizadoPor || 'Operador',
      quantidade: estoqueAtual,
      precoMedio: custoMedio,
      precoUnitario: custoUnitario,
    };

    // Salva no Firestore tratando todos os campos undefined com sanitizeFirestoreDoc
    const payloadSanitizado = sanitizeFirestoreDoc(itemFinal);
    await db.collection(COLS.ITENS).doc(id).set(payloadSanitizado, { merge: true });

    // Atualiza cache em memória
    const idx = this.itens.findIndex(i => i.id === id);
    if (idx >= 0) {
      this.itens[idx] = itemFinal;
    } else {
      this.itens.unshift(itemFinal);
    }
    this.saveToCache();
    this.notify();

    return itemFinal;
  }

  public async deleteItem(id: string): Promise<void> {
    try {
      await db.collection(COLS.ITENS).doc(id).delete();
    } catch (err: any) {
      const code = String(err?.code || err?.message || '').toLowerCase();
      if (code.includes('permission') || code.includes('denied')) {
        // Fallback compatível com firestore.rules (allow delete: if false): inativação lógica sincronizada
        await db.collection(COLS.ITENS).doc(id).update(sanitizeFirestoreDoc({
          status: 'EXCLUIDO',
          atualizadoEm: new Date().toISOString(),
        }));
      } else {
        throw err;
      }
    }
    this.itens = this.itens.filter(i => i.id !== id);
    this.saveToCache();
    this.notify();
  }

  /**
   * Gera o próximo código sequencial padronizado por categoria e área
   */
  public getNextCodigoItem(prefixo: string = 'PEC', area: AlmoxarifadoArea = 'armazem'): string {
    const pref = (prefixo || 'PEC').trim().toUpperCase();
    let maxNum = 0;

    const itensArea = this.getItens(area);
    itensArea.forEach(item => {
      const cod = (item.codigo || '').trim().toUpperCase();
      // Busca estritamente pelo prefixo da categoria solicitada (ex: EPI-001)
      const match = cod.match(new RegExp(`^${pref}-?(\\d+)`));
      if (match && match[1]) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num) && num > maxNum) {
          maxNum = num;
        }
      }
    });

    const next = maxNum + 1;
    return `${pref}-${String(next).padStart(3, '0')}`;
  }

  // --- MOVIMENTAÇÕES (ENTRADA, SAÍDA, AJUSTE) ---

  public async registrarMovimentacao(params: {
    area?: AlmoxarifadoArea;
    itemId?: string;
    codigo?: string;
    tipo: AlmoxarifadoTipoMovimento;
    quantidade: number;
    custoUnitario?: number;
    usuario: string;
    setor?: string;
    solicitante?: string;
    fornecedor?: string;
    motivo?: string;
    numeroOs?: string;
    equipamento?: string;
    ativoTag?: string;
    ativoId?: string;
    lote?: string;
    validade?: string;
    observacao?: string;
  }): Promise<AlmoxarifadoMovimentacao> {
    const idOrCode = params.itemId || params.codigo;
    if (!idOrCode) {
      throw new Error('Identificador ou código do item não informado.');
    }

    const item = this.getItem(idOrCode, params.area);
    if (!item) {
      throw new Error(`Item ${idOrCode} não encontrado no catálogo do Almoxarifado.`);
    }

    const qtd = Math.abs(Number(params.quantidade));
    if (isNaN(qtd) || qtd <= 0) {
      throw new Error('Quantidade informada deve ser maior que zero.');
    }

    const saldoAnterior = item.estoqueAtual || 0;
    let saldoResultante = saldoAnterior;
    const custoInformado = Number(params.custoUnitario ?? item.custoMedio ?? item.custoUnitario ?? 0);
    let novoCustoMedio = item.custoMedio || custoInformado;

    if (params.tipo === 'ENTRADA') {
      saldoResultante = saldoAnterior + qtd;
      // Recálculo do Custo Médio Ponderado
      if (saldoResultante > 0) {
        novoCustoMedio = ((saldoAnterior * (item.custoMedio || 0)) + (qtd * custoInformado)) / saldoResultante;
      }
    } else if (params.tipo === 'SAIDA') {
      if (saldoAnterior < qtd) {
        throw new Error(`Saldo insuficiente para saída. Disponível: ${saldoAnterior} ${item.unidade}, Solicitado: ${qtd} ${item.unidade}.`);
      }
      saldoResultante = saldoAnterior - qtd;
    } else if (params.tipo === 'AJUSTE') {
      // Ajuste define o saldo físico direto
      saldoResultante = Number(params.quantidade);
    }

    const novoStatus = calcularStatusEstoque(saldoResultante, item.estoqueMinimo);

    // Atualiza saldo e grava movimentação em transação atômica no Firestore (evita lost update PC + Mobile)
    let saldoAnteriorFinal = item.estoqueAtual || 0;
    let saldoResultanteFinal = saldoResultante;
    let custoMedioFinal = novoCustoMedio;

    const nowTx = new Date();
    const movId = `mov_${nowTx.getTime()}_${Math.random().toString(36).substring(2, 6)}`;
    const dataHoraIsoTx = nowTx.toISOString();
    const dataFormatadaTx = dataHoraIsoTx.split('T')[0];

    const targetArea: AlmoxarifadoArea = params.area || item.area || 'armazem';
    const hasOsVinculo = targetArea === 'armazem' && Boolean(params.numeroOs);
    const numeroOsFinal = hasOsVinculo ? String(params.numeroOs) : undefined;
    const equipamentoFinal = hasOsVinculo ? (params.equipamento || undefined) : undefined;
    const ativoTagFinal = hasOsVinculo ? (params.ativoTag || undefined) : undefined;
    const ativoIdFinal = hasOsVinculo ? (params.ativoId || undefined) : undefined;

    const itemRef = db.collection(COLS.ITENS).doc(item.id);
    const movRef = db.collection(COLS.MOVIMENTACOES).doc(movId);

    const buildMovPayload = (sAnt: number, sRes: number): AlmoxarifadoMovimentacao => ({
      id: movId,
      area: targetArea,
      itemId: item.id,
      codigo: item.codigo,
      descricao: item.descricao,
      tipo: params.tipo,
      quantidade: qtd,
      saldoAnterior: sAnt,
      saldoResultante: sRes,
      custoUnitario: custoInformado,
      valorTotal: qtd * custoInformado,
      dataHora: dataHoraIsoTx,
      data: dataFormatadaTx,
      usuario: params.usuario,
      origem: params.tipo === 'ENTRADA' ? (params.fornecedor || 'Fornecedor') : (targetArea === 'armazem' ? 'Almoxarifado do Armazém' : targetArea === 'embalagem' ? 'Almoxarifado Embalagem' : 'Almoxarifado Administrativo'),
      destino: params.tipo === 'SAIDA' ? (params.setor || 'Operação') : 'Estoque Físico',
      solicitante: params.solicitante || '',
      fornecedor: params.fornecedor || '',
      motivo: params.motivo || '',
      numeroOs: numeroOsFinal,
      equipamento: equipamentoFinal,
      ativoTag: ativoTagFinal,
      ativoId: ativoIdFinal,
      lote: params.lote || '',
      validade: params.validade || '',
      observacao: params.observacao || '',
    });

    let novaMovimentacao: AlmoxarifadoMovimentacao;

    const hasCustomMockTx = Object.prototype.hasOwnProperty.call(db, 'runTransaction');
    const isRealFirestoreRef = Boolean((itemRef as any)?.firestore && (movRef as any)?.firestore);

    if (typeof db.runTransaction === 'function' && (hasCustomMockTx || isRealFirestoreRef)) {
      novaMovimentacao = await db.runTransaction(async (tx) => {
        const snap = await tx.get(itemRef);
        const serverData = snap.exists ? (snap.data() || {}) : {};
        const sAnt = snap.exists ? Number(serverData.estoqueAtual ?? serverData.quantidade ?? 0) : (item.estoqueAtual || 0);
        const custoMedioAtual = snap.exists ? Number(serverData.custoMedio ?? serverData.precoMedio ?? item.custoMedio ?? 0) : (item.custoMedio || 0);
        let sRes = sAnt;
        let cMedio = custoMedioAtual || custoInformado;

        if (params.tipo === 'ENTRADA') {
          sRes = sAnt + qtd;
          if (sRes > 0) {
            cMedio = ((sAnt * custoMedioAtual) + (qtd * custoInformado)) / sRes;
          }
        } else if (params.tipo === 'SAIDA') {
          if (sAnt < qtd) {
            throw new Error(`Saldo insuficiente para saída no servidor. Disponível: ${sAnt} ${item.unidade}, Solicitado: ${qtd} ${item.unidade}.`);
          }
          sRes = sAnt - qtd;
        } else if (params.tipo === 'AJUSTE') {
          sRes = Number(params.quantidade);
        }

        const st = calcularStatusEstoque(sRes, Number(serverData.estoqueMinimo ?? item.estoqueMinimo ?? 0));
        const movObj = buildMovPayload(sAnt, sRes);

        tx.update(itemRef, sanitizeFirestoreDoc({
          estoqueAtual: sRes,
          custoMedio: cMedio,
          custoUnitario: custoInformado > 0 ? custoInformado : (serverData.custoUnitario ?? item.custoUnitario),
          status: st,
          atualizadoEm: dataHoraIsoTx,
          atualizadoPor: params.usuario,
          ...(params.tipo === 'ENTRADA' && params.lote ? { lote: params.lote } : {}),
          ...(params.tipo === 'ENTRADA' && params.validade ? { dataValidade: params.validade, validade: params.validade } : {}),
        }));
        tx.set(movRef, sanitizeFirestoreDoc(movObj));

        saldoAnteriorFinal = sAnt;
        saldoResultanteFinal = sRes;
        custoMedioFinal = cMedio;
        return movObj;
      });
    } else {
      novaMovimentacao = buildMovPayload(saldoAnteriorFinal, saldoResultanteFinal);
      await itemRef.update(sanitizeFirestoreDoc({
        estoqueAtual: saldoResultanteFinal,
        custoMedio: custoMedioFinal,
        custoUnitario: custoInformado > 0 ? custoInformado : item.custoUnitario,
        status: novoStatus,
        atualizadoEm: dataHoraIsoTx,
        atualizadoPor: params.usuario,
        ...(params.tipo === 'ENTRADA' && params.lote ? { lote: params.lote } : {}),
        ...(params.tipo === 'ENTRADA' && params.validade ? { dataValidade: params.validade, validade: params.validade } : {}),
      }));
      await movRef.set(sanitizeFirestoreDoc(novaMovimentacao));
    }

    const statusFinalItem = calcularStatusEstoque(saldoResultanteFinal, item.estoqueMinimo);
    // Atualiza estados locais após confirmação da transação no servidor
    item.estoqueAtual = saldoResultanteFinal;
    item.quantidade = saldoResultanteFinal;
    item.custoMedio = custoMedioFinal;
    item.precoMedio = custoMedioFinal;
    item.status = statusFinalItem;
    if (params.tipo === 'ENTRADA' && params.lote) item.lote = params.lote;
    if (params.tipo === 'ENTRADA' && params.validade) { item.dataValidade = params.validade; item.validade = params.validade; }
    
    // Evita duplicação caso o onSnapshot já tenha entregue a mesma movimentação
    if (!this.movimentacoes.some(m => m.id === movId)) {
      this.movimentacoes.unshift(novaMovimentacao);
    }

    this.saveToCache();
    this.notify();

    return novaMovimentacao;
  }

  public calcularSaldoEstornavelSaida(
    saida: AlmoxarifadoMovimentacao,
    todasMovimentacoes?: AlmoxarifadoMovimentacao[]
  ): SaldoEstornavelResult {
    return calcularSaldoEstornavelSaida(saida, todasMovimentacoes || this.movimentacoes || []);
  }

  public async deleteMovimentacao(id: string, reverterSaldo: boolean = true): Promise<void> {
    const mov = this.movimentacoes.find(m => m.id === id);
    const nowIso = new Date().toISOString();

    const resolverNovoSaldo = (movData: any, itemData: any): { novoSaldo: number; qtd: number; novoStatus: string } => {
      const saldoAtual = Number(itemData.estoqueAtual ?? itemData.quantidade ?? 0);
      const qtd = Math.abs(Number(movData.quantidade || 0));
      let novoSaldo = saldoAtual;

      if (movData.tipo === 'ENTRADA') {
        novoSaldo = Math.max(0, saldoAtual - qtd);
      } else if (movData.tipo === 'SAIDA') {
        const infoSaldo = this.calcularSaldoEstornavelSaida(movData as AlmoxarifadoMovimentacao);
        novoSaldo = saldoAtual + infoSaldo.saldoEstornavel;
      } else if (movData.tipo === 'AJUSTE' && movData.saldoAnterior !== undefined && movData.saldoAnterior !== null) {
        novoSaldo = Math.max(0, Number(movData.saldoAnterior));
      }

      const novoStatus = calcularStatusEstoque(novoSaldo, Number(itemData.estoqueMinimo || 0));
      return { novoSaldo, qtd, novoStatus };
    };

    const executarTransacaoExclusao = async (usarSoftDelete: boolean) => {
      await db.runTransaction(async (tx) => {
        const movRef = db.collection(COLS.MOVIMENTACOES).doc(id);
        const movSnap = await tx.get(movRef);
        const movData = (movSnap.exists ? movSnap.data() : mov) as any;

        if (!movData || movData.statusEstorno === 'EXCLUIDO_LOGICO') {
          return;
        }

        const itemIdTarget = movData.itemId || mov?.itemId || this.getItem(movData.codigo || mov?.codigo || '')?.id;
        let qtdMov = Math.abs(Number(movData.quantidade || 0));

        if (reverterSaldo && itemIdTarget && !movData.isEstornadoTotal) {
          const itemRef = db.collection(COLS.ITENS).doc(itemIdTarget);
          const itemSnap = await tx.get(itemRef);
          if (itemSnap.exists) {
            const itemData = itemSnap.data() || {};
            const calc = resolverNovoSaldo(movData, itemData);
            qtdMov = calc.qtd;
            tx.update(itemRef, sanitizeFirestoreDoc({
              estoqueAtual: calc.novoSaldo,
              quantidade: calc.novoSaldo,
              status: calc.novoStatus,
              atualizadoEm: nowIso,
              atualizadoPor: 'Estorno Operacional',
            }));
          }
        }

        if (usarSoftDelete) {
          if (movSnap.exists) {
            tx.update(movRef, sanitizeFirestoreDoc({
              quantidadeEstornada: qtdMov,
              saldoEstornavel: 0,
              isEstornadoTotal: true,
              statusEstorno: 'EXCLUIDO_LOGICO',
              motivoEstornoHistorico: 'Exclusão operacional sincronizada',
              updatedAt: nowIso,
            }));
          }
        } else {
          tx.delete(movRef);
        }
      });
    };

    try {
      await executarTransacaoExclusao(false);
    } catch (err: any) {
      const code = String(err?.code || err?.message || '').toLowerCase();
      if (code.includes('permission') || code.includes('denied')) {
        // Regras atuais bloqueiam delete físico em almoxarifado_movimentacoes: usa estorno lógico atômico permitido
        await executarTransacaoExclusao(true);
      } else {
        throw err;
      }
    }

    if (mov && reverterSaldo && !(mov as any).isEstornadoTotal) {
      const item = this.getItem(mov.itemId || mov.codigo || '');
      if (item) {
        const calc = resolverNovoSaldo(mov, item);
        item.estoqueAtual = calc.novoSaldo;
        item.status = calc.novoStatus as AlmoxarifadoItem['status'];
      }
    }

    // Remove do cache local apenas após confirmação transacional no servidor
    this.movimentacoes = this.movimentacoes.filter(m => m.id !== id);
    this.saveToCache();
    this.notify();
  }

  /**
   * Realiza o estorno/devolução parcial de uma saída existente no Almoxarifado,
   * preservando a movimentação original, vinculando a devolução e ajustando custos na O.S. e Patrimônio.
   */
  public async estornarParcialmenteSaida(params: {
    movimentacaoId: string;
    quantidade: number;
    motivo: string;
    usuario: string;
  }): Promise<{ movimentacaoDevolucao: AlmoxarifadoMovimentacao; movimentacaoOriginalAtualizada: AlmoxarifadoMovimentacao }> {
    if (this.estornoLocks.has(params.movimentacaoId)) {
      throw new Error('Já existe uma operação de estorno em processamento para esta movimentação. Aguarde.');
    }
    this.estornoLocks.add(params.movimentacaoId);

    try {
      const movOriginal = this.movimentacoes.find(m => m.id === params.movimentacaoId);
      if (!movOriginal) {
        throw new Error(`Movimentação de saída com ID ${params.movimentacaoId} não foi localizada.`);
      }

      if (movOriginal.tipo !== 'SAIDA') {
        throw new Error('Apenas movimentações do tipo SAÍDA podem receber estorno ou devolução.');
      }

    // Reconciliação autoritativa com estornos novos e históricos (inclusive por cancelamento e remoção de O.S.)
    const infoSaldo = this.calcularSaldoEstornavelSaida(movOriginal);
    const qtdOriginal = infoSaldo.quantidadeOriginal;
    const jaEstornado = infoSaldo.quantidadeEstornada;
    const saldoEstornavel = infoSaldo.saldoEstornavel;

    if (saldoEstornavel <= 0) {
      throw new Error(`Esta saída já foi integralmente estornada ao estoque (${infoSaldo.motivoEstornoHistorico || 'estorno ou devolução anterior'}). Saldo estornável: 0.`);
    }

    const qtdDevolver = Number(params.quantidade);
    if (isNaN(qtdDevolver) || qtdDevolver <= 0) {
      throw new Error('A quantidade para devolução deve ser maior que zero.');
    }

    if (qtdDevolver > saldoEstornavel) {
      throw new Error(`Quantidade solicitada (${qtdDevolver}) é superior ao saldo ainda estornável (${saldoEstornavel}).`);
    }

    const motivoInformado = (params.motivo || '').trim();
    if (!motivoInformado) {
      throw new Error('O motivo da devolução / estorno parcial é obrigatório.');
    }

    // 1. Atualizar o saldo físico do item no Almoxarifado
    const item = this.getItem(movOriginal.itemId || movOriginal.codigo || '');
    if (!item) {
      throw new Error(`Peça vinculada [${movOriginal.codigoItem || movOriginal.codigo || ''}] não foi encontrada no catálogo.`);
    }

    const saldoAnteriorItem = item.estoqueAtual || 0;
    const novoSaldoItem = saldoAnteriorItem + qtdDevolver;
    const novoStatusItem = calcularStatusEstoque(novoSaldoItem, item.estoqueMinimo);
    const nowIso = new Date().toISOString();
    const dataFormatada = nowIso.split('T')[0];

    await db.collection(COLS.ITENS).doc(item.id).update(sanitizeFirestoreDoc({
      estoqueAtual: novoSaldoItem,
      status: novoStatusItem,
      atualizadoEm: nowIso,
      atualizadoPor: params.usuario || 'Estorno Parcial',
    }));

    item.estoqueAtual = novoSaldoItem;
    item.quantidade = novoSaldoItem;
    item.status = novoStatusItem;

    // 2. Criar a nova movimentação oficial de Devolução (ENTRADA vinculada)
    const movDevolucaoId = `mov_estorno_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const custoUnitario = Number(movOriginal.custoUnitario || item.custoMedio || 0);
    const valorTotalDevolvido = qtdDevolver * custoUnitario;

    const novaDevolucao: AlmoxarifadoMovimentacao = {
      id: movDevolucaoId,
      area: movOriginal.area || item.area || 'armazem',
      itemId: item.id,
      codigo: item.codigo,
      descricao: item.descricao,
      tipo: 'ENTRADA',
      subtipo: 'DEVOLUCAO_PARCIAL',
      movimentoOrigemId: movOriginal.id,
      quantidade: qtdDevolver,
      saldoAnterior: saldoAnteriorItem,
      saldoResultante: novoSaldoItem,
      custoUnitario: custoUnitario,
      valorTotal: valorTotalDevolvido,
      dataHora: nowIso,
      data: dataFormatada,
      usuario: params.usuario,
      origem: movOriginal.destino || 'Devolução Operacional',
      destino: 'Estoque Físico',
      solicitante: movOriginal.solicitante || '',
      fornecedor: '',
      motivo: `Devolução parcial da saída (Ref: ${movOriginal.id}): ${motivoInformado}`,
      numeroOs: movOriginal.numeroOs,
      equipamento: movOriginal.equipamento,
      ativoTag: movOriginal.ativoTag,
      ativoId: movOriginal.ativoId,
      lote: movOriginal.lote || '',
      validade: movOriginal.validade || '',
      observacao: `Estorno de ${qtdDevolver} un da saída original de ${qtdOriginal} un realizada em ${movOriginal.dataHora || movOriginal.data}. Motivo: ${motivoInformado}`
    };

    await db.collection(COLS.MOVIMENTACOES).doc(movDevolucaoId).set(sanitizeFirestoreDoc(novaDevolucao));

    // 3. Atualizar a movimentação de saída original com os dados do estorno
    const novaQtdEstornada = jaEstornado + qtdDevolver;
    const novoSaldoEstornavel = Math.max(0, qtdOriginal - novaQtdEstornada);
    const novosEstornosIds = [...(movOriginal.estornosIds || []), movDevolucaoId];

    await db.collection(COLS.MOVIMENTACOES).doc(movOriginal.id).update(sanitizeFirestoreDoc({
      quantidadeEstornada: novaQtdEstornada,
      saldoEstornavel: novoSaldoEstornavel,
      estornosIds: novosEstornosIds,
      atualizadoEm: nowIso,
      atualizadoPor: params.usuario,
    }));

    movOriginal.quantidadeEstornada = novaQtdEstornada;
    movOriginal.saldoEstornavel = novoSaldoEstornavel;
    movOriginal.estornosIds = novosEstornosIds;

    // Adiciona a nova devolução no cache local
    if (!this.movimentacoes.some(m => m.id === movDevolucaoId)) {
      this.movimentacoes.unshift(novaDevolucao);
    }

    this.saveToCache();
    this.notify();

    // 4. Integração com O.S e Patrimônio (se houver número de O.S vinculado)
    if (movOriginal.numeroOs) {
      try {
        const { manutencaoService } = await import('./manutencaoService');
        await manutencaoService.ajustarCustoPecaPorEstorno({
          numeroOs: movOriginal.numeroOs,
          itemIdOrCodigo: movOriginal.itemId || movOriginal.codigo || item.id,
          quantidadeDevolvida: qtdDevolver,
          valorDevolvido: valorTotalDevolvido,
          usuario: params.usuario,
          motivo: motivoInformado,
        });
      } catch (osErr) {
        console.warn(`[AlmoxarifadoService] Falha ao sincronizar estorno parcial com a O.S #${movOriginal.numeroOs}:`, osErr);
      }
    }

      return {
        movimentacaoDevolucao: novaDevolucao,
        movimentacaoOriginalAtualizada: movOriginal
      };
    } finally {
      this.estornoLocks.delete(params.movimentacaoId);
    }
  }

  public async deleteMultipleMovimentacoes(ids: string[], reverterSaldo: boolean = true): Promise<number> {
    if (!ids || ids.length === 0) return 0;
    let deletedCount = 0;
    let firstError: any = null;
    for (const id of ids) {
      try {
        await this.deleteMovimentacao(id, reverterSaldo);
        deletedCount++;
      } catch (err) {
        if (!firstError) firstError = err;
        console.error(`[AlmoxarifadoService] Erro ao excluir movimentação ${id}:`, err);
      }
    }
    if (firstError && deletedCount === 0) {
      throw firstError;
    }
    return deletedCount;
  }

  public async deleteMultipleItens(ids: string[]): Promise<number> {
    if (!ids || ids.length === 0) return 0;
    let deletedCount = 0;
    let firstError: any = null;
    for (const id of ids) {
      try {
        await this.deleteItem(id);
        deletedCount++;
      } catch (err) {
        if (!firstError) firstError = err;
        console.error(`[AlmoxarifadoService] Erro ao excluir item ${id}:`, err);
      }
    }
    if (firstError && deletedCount === 0) {
      throw firstError;
    }
    return deletedCount;
  }

  public async deleteSolicitacao(id: string): Promise<void> {
    await db.collection(COLS.SOLICITACOES).doc(id).delete();
    this.solicitacoes = this.solicitacoes.filter(s => s.id !== id);
    this.saveToCache();
    this.notify();
  }

  public async deleteMultipleSolicitacoes(ids: string[]): Promise<number> {
    if (!ids || ids.length === 0) return 0;
    let deletedCount = 0;
    let firstError: any = null;
    for (const id of ids) {
      try {
        await this.deleteSolicitacao(id);
        deletedCount++;
      } catch (err) {
        if (!firstError) firstError = err;
        console.error(`[AlmoxarifadoService] Erro ao excluir solicitação ${id}:`, err);
      }
    }
    if (firstError && deletedCount === 0) {
      throw firstError;
    }
    return deletedCount;
  }

  // --- SOLICITAÇÕES DE MATERIAIS ---

  public async criarSolicitacao(params: {
    solicitante: string;
    setor: string;
    numeroOs?: string;
    itens: {
      itemId: string;
      quantidade: number;
    }[];
    observacoes?: string;
  }): Promise<AlmoxarifadoSolicitacao> {
    const now = new Date();
    const countThisYear = this.solicitacoes.length + 1;
    const numeroSolicitacao = `REQ-${now.getFullYear()}-${String(countThisYear).padStart(3, '0')}`;
    const id = `req_${now.getTime()}`;

    const itensResolvidos = params.itens.map(it => {
      const item = this.getItem(it.itemId);
      if (!item) throw new Error(`Item ${it.itemId} não localizado.`);
      return {
        itemId: item.id,
        codigo: item.codigo,
        descricao: item.descricao,
        quantidade: it.quantidade,
        unidade: item.unidade,
        atendidaQtd: 0,
      };
    });

    const novaSolicitacao: AlmoxarifadoSolicitacao = {
      id,
      numeroSolicitacao,
      dataHora: now.toISOString(),
      data: now.toISOString().split('T')[0],
      solicitante: params.solicitante,
      setor: params.setor,
      numeroOs: params.numeroOs ? String(params.numeroOs) : undefined,
      status: 'PENDENTE',
      itens: itensResolvidos,
      observacoes: params.observacoes || '',
    };

    await db.collection(COLS.SOLICITACOES).doc(id).set(novaSolicitacao);
    this.solicitacoes.unshift(novaSolicitacao);
    this.saveToCache();
    this.notify();

    return novaSolicitacao;
  }

  public async atualizarStatusSolicitacao(id: string, novoStatus: AlmoxarifadoStatusSolicitacao, usuario: string = 'Operador'): Promise<void> {
    const sol = this.solicitacoes.find(s => s.id === id);
    if (!sol) throw new Error('Solicitação não encontrada.');

    const updateData: Partial<AlmoxarifadoSolicitacao> = {
      status: novoStatus,
    };

    if (novoStatus === 'ATENDIDA') {
      updateData.atendidoPor = usuario;
      updateData.atendidoEm = new Date().toISOString();
    }

    await db.collection(COLS.SOLICITACOES).doc(id).update(updateData);
    Object.assign(sol, updateData);
    this.saveToCache();
    this.notify();
  }

  public async atenderSolicitacaoComBaixa(id: string, usuario: string = 'Operador', numeroOs?: string): Promise<boolean> {
    const sol = this.solicitacoes.find(s => s.id === id);
    if (!sol) throw new Error('Solicitação não encontrada.');

    const osVinculo = numeroOs || sol.numeroOs;

    // Dá baixa em cada item da solicitação
    for (const it of sol.itens) {
      await this.registrarMovimentacao({
        itemId: it.itemId,
        tipo: 'SAIDA',
        quantidade: it.quantidade,
        usuario,
        setor: sol.setor,
        solicitante: sol.solicitante,
        numeroOs: osVinculo,
        motivo: `Atendimento de Solicitação #${sol.numeroSolicitacao}`,
      });
      it.atendidaQtd = it.quantidade;
    }

    await this.atualizarStatusSolicitacao(id, 'ATENDIDA', usuario);
    return true;
  }

  // --- CONFIGURAÇÃO ---

  public async saveConfig(newConfig: Partial<AlmoxarifadoConfig>): Promise<void> {
    const merged = { ...this.config, ...newConfig };
    const categoriasNormalizadas = normalizarCategoriasAlmoxarifado(merged);

    const configPronta: AlmoxarifadoConfig = {
      ...merged,
      categoriasLista: categoriasNormalizadas,
      categorias: categoriasNormalizadas.map(c => c.nome),
    };

    this.config = configPronta;
    await db.collection(COLS.CONFIG).doc('global').set(sanitizeFirestoreDoc(this.config), { merge: true });
    this.saveToCache();
    this.notify();
  }

  public async salvarConfig(newConfig: Partial<AlmoxarifadoConfig>): Promise<void> {
    return this.saveConfig(newConfig);
  }

  // --- INTELIGÊNCIA DE ESTOQUE MÍNIMO E ANÁLISE DE CONSUMO ---

  /**
   * Atualiza manualmente ou via aceitação da sugestão o estoque mínimo de um item
   */
  public async atualizarEstoqueMinimo(itemId: string, novoMinimo: number, usuario: string = 'Operador'): Promise<void> {
    const item = this.getItem(itemId);
    if (!item) throw new Error(`Item ${itemId} não localizado para atualização.`);

    const min = Math.max(0, Number(novoMinimo) || 0);
    const novoStatus = calcularStatusEstoque(item.estoqueAtual, min);
    const now = new Date().toISOString();

    await db.collection(COLS.ITENS).doc(item.id).update({
      estoqueMinimo: min,
      status: novoStatus,
      atualizadoEm: now,
      atualizadoPor: usuario,
    });

    item.estoqueMinimo = min;
    item.status = novoStatus;
    item.atualizadoEm = now;
    item.atualizadoPor = usuario;

    this.saveToCache();
    this.notify();
  }

  /**
   * Analisa o comportamento histórico de consumo de um item específico
   * Calcula: total consumido, consumo no mês, últimos 3 meses, média mensal,
   * tendência, classificação de consumo e sugestão inteligente de estoque mínimo.
   */
  public analisarConsumoItem(itemIdOrCode: string): AlmoxarifadoAnaliseItem {
    const item = this.getItem(itemIdOrCode);
    if (!item) {
      return {
        itemId: itemIdOrCode,
        codigo: itemIdOrCode,
        descricao: 'Item não localizado',
        categoria: 'Geral',
        estoqueAtual: 0,
        estoqueMinimoAtual: 0,
        estoqueMinimoSugerido: null,
        motivoSugestao: 'Dados históricos insuficientes ou item em inicialização.',
        temHistoricoSuficiente: false,
        classificacaoConsumo: 'BAIXO_CONSUMO',
        totalConsumidoGeral: 0,
        consumoMesAtual: 0,
        consumoUltimos3Meses: 0,
        mediaMensalConsumo: 0,
        mediaDiariaConsumo: 0,
        totalSaidasCount: 0,
        ultimaSaidaData: null,
        ultimaSaidaMotivo: null,
        tendencia: 'INSUFICIENTE',
        tendenciaPercentual: 0,
        sugestaoCompraQtd: 0,
        grauCriticidade: 'NORMAL',
        pontuacaoCriticidade: 0,
        historicoMensal: [],
        custoUnitario: 0,
        custoMedio: 0,
        valorTotalEstoque: 0,
      };
    }

    const itemArea = item.area || 'armazem';
    const saidas = this.movimentacoes
      .filter(m => (m.itemId === item.id || (m.codigo === item.codigo && (m.area || 'armazem') === itemArea)) && m.tipo === 'SAIDA')
      .sort((a, b) => new Date(b.dataHora || b.data).getTime() - new Date(a.dataHora || a.data).getTime());

    const estoqueAtual = Number(item.estoqueAtual ?? 0);
    const estoqueMinimoAtual = Number(item.estoqueMinimo ?? 0);
    const custoUnitario = Number(item.custoUnitario || item.custoMedio || 0);
    const custoMedio = Number(item.custoMedio || custoUnitario);
    const valorTotalEstoque = estoqueAtual * custoMedio;

    const diasMargem = this.config.diasMargemSeguranca || 15;
    const diasCobertura = this.config.diasCoberturaEstoque || 30;

    // Gerar meses dos últimos 6 meses (incluindo o atual)
    const now = new Date();
    const mesesRotulos = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const historicoMensal: AlmoxarifadoConsumoMes[] = [];

    for (let i = 0; i < 6; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ano = d.getFullYear();
      const mesNum = String(d.getMonth() + 1).padStart(2, '0');
      const mesAno = `${ano}-${mesNum}`;
      const mesRotulo = `${mesesRotulos[d.getMonth()]}/${String(ano).slice(2)}`;

      const saidasMes = saidas.filter(m => {
        const dataStr = m.data || m.dataHora || '';
        return dataStr.startsWith(mesAno);
      });

      const quantidade = saidasMes.reduce((acc, m) => acc + (Number(m.quantidade) || 0), 0);
      const valorTotal = saidasMes.reduce((acc, m) => acc + (Number(m.valorTotal) || 0), 0);

      historicoMensal.push({
        mesAno,
        mesRotulo,
        quantidade,
        valorTotal,
        saidasCount: saidasMes.length,
      });
    }

    const totalConsumidoGeral = saidas.reduce((acc, m) => acc + (Number(m.quantidade) || 0), 0);
    const totalSaidasCount = saidas.length;
    const ultimaSaida = saidas[0] || null;

    // Se não há histórico suficiente de saídas
    if (totalSaidasCount === 0 || totalConsumidoGeral <= 0) {
      let grauCrit: 'CRITICO' | 'ALTO' | 'MEDIO' | 'NORMAL' = 'NORMAL';
      if (estoqueAtual <= 0) grauCrit = 'CRITICO';
      else if (estoqueAtual <= estoqueMinimoAtual) grauCrit = 'ALTO';

      return {
        itemId: item.id,
        codigo: item.codigo,
        descricao: item.descricao,
        categoria: item.categoria,
        estoqueAtual,
        estoqueMinimoAtual,
        estoqueMinimoSugerido: null,
        motivoSugestao: 'Dados insuficientes para calcular o estoque mínimo sugerido.',
        temHistoricoSuficiente: false,
        classificacaoConsumo: 'DADOS_INSUFICIENTES',
        totalConsumidoGeral: 0,
        consumoMesAtual: 0,
        consumoUltimos3Meses: 0,
        mediaMensalConsumo: 0,
        mediaDiariaConsumo: 0,
        totalSaidasCount: 0,
        ultimaSaidaData: null,
        ultimaSaidaMotivo: null,
        tendencia: 'INSUFICIENTE',
        tendenciaPercentual: 0,
        sugestaoCompraQtd: estoqueAtual <= estoqueMinimoAtual ? Math.max(0, estoqueMinimoAtual - estoqueAtual) : 0,
        grauCriticidade: grauCrit,
        pontuacaoCriticidade: estoqueAtual <= 0 ? 50 : estoqueAtual <= estoqueMinimoAtual ? 35 : 0,
        historicoMensal,
        custoUnitario,
        custoMedio,
        valorTotalEstoque,
      };
    }

    const consumoMesAtual = historicoMensal[0]?.quantidade || 0;
    const consumoUltimos3Meses = historicoMensal.slice(0, 3).reduce((acc, m) => acc + m.quantidade, 0);

    // Média mensal (baseada nos últimos 3 meses ou no total de saídas disponíveis)
    const mediaMensalConsumo = Math.round((consumoUltimos3Meses / 3) * 10) / 10 || Math.round(totalConsumidoGeral * 10) / 10;
    const mediaDiariaConsumo = Math.round((mediaMensalConsumo / 30) * 100) / 100;

    // Tendência comparando mês atual com mês anterior
    const consumoRecente = historicoMensal[0]?.quantidade || 0;
    const consumoAnterior = historicoMensal[1]?.quantidade || 0;
    let tendencia: 'ALTA' | 'ESTAVEL' | 'BAIXA' | 'INSUFICIENTE' = 'ESTAVEL';
    let tendenciaPercentual = 0;

    if (consumoAnterior > 0) {
      tendenciaPercentual = Math.round(((consumoRecente - consumoAnterior) / consumoAnterior) * 100);
      if (tendenciaPercentual >= 20) tendencia = 'ALTA';
      else if (tendenciaPercentual <= -20) tendencia = 'BAIXA';
      else tendencia = 'ESTAVEL';
    } else if (consumoRecente > 0) {
      tendencia = 'ALTA';
      tendenciaPercentual = 100;
    }

    // Classificação de consumo baseada em frequência e volume real
    let classificacaoConsumo: AlmoxarifadoClassificacaoConsumo = 'CONSUMO_NORMAL';
    if (mediaMensalConsumo >= 30 || totalSaidasCount >= 8) {
      classificacaoConsumo = 'CONSUMO_MUITO_ALTO';
    } else if (mediaMensalConsumo >= 12 || totalSaidasCount >= 4) {
      classificacaoConsumo = 'ALTO_CONSUMO';
    } else if (mediaMensalConsumo >= 3 || totalSaidasCount >= 2) {
      classificacaoConsumo = 'CONSUMO_NORMAL';
    } else {
      classificacaoConsumo = 'BAIXO_CONSUMO';
    }

    // Cálculo da Sugestão de Estoque Mínimo
    const baseDiaria = Math.max(mediaDiariaConsumo, (consumoRecente > 0 ? consumoRecente / 30 : 0));
    let estoqueMinimoSugerido = Math.ceil(baseDiaria * diasMargem);
    if (estoqueMinimoSugerido < 1) estoqueMinimoSugerido = 1;

    if (tendencia === 'ALTA' && tendenciaPercentual > 25) {
      estoqueMinimoSugerido = Math.ceil(estoqueMinimoSugerido * 1.25);
    }

    let motivoSugestao = '';
    if (estoqueMinimoSugerido > estoqueMinimoAtual) {
      motivoSugestao = `Consumo médio recente (${mediaMensalConsumo} ${item.unidade}/mês) acima do estoque mínimo atual (${estoqueMinimoAtual}).`;
    } else if (tendencia === 'ALTA') {
      motivoSugestao = `Item com aceleração de consumo (+${tendenciaPercentual}% no período recente).`;
    } else if (totalSaidasCount >= 6) {
      motivoSugestao = `Item com alta frequência de saídas e giros operacionais frequentes.`;
    } else if (estoqueMinimoSugerido < estoqueMinimoAtual) {
      motivoSugestao = `Consumo médio recente reduzido. Sugestão otimiza capital imobilizado.`;
    } else {
      motivoSugestao = `Estoque mínimo atual está calibrado com o consumo médio diário (${mediaDiariaConsumo} ${item.unidade}/dia).`;
    }

    // Sugestão de Reposição / Compra
    let sugestaoCompraQtd = 0;
    const coberturaEsperada = Math.ceil(baseDiaria * (diasCobertura + diasMargem));
    if (estoqueAtual <= estoqueMinimoAtual || estoqueAtual <= (baseDiaria * 7)) {
      sugestaoCompraQtd = Math.max(0, coberturaEsperada - estoqueAtual);
    }

    // Pontuação de Criticidade (Score Multicritério)
    let pontuacaoCriticidade = 0;
    if (estoqueAtual <= 0) pontuacaoCriticidade += 50;
    else if (estoqueAtual <= estoqueMinimoAtual) pontuacaoCriticidade += 35;
    else if (estoqueAtual <= estoqueMinimoAtual * 1.25) pontuacaoCriticidade += 20;

    if (classificacaoConsumo === 'CONSUMO_MUITO_ALTO') pontuacaoCriticidade += 30;
    else if (classificacaoConsumo === 'ALTO_CONSUMO') pontuacaoCriticidade += 20;
    else if (classificacaoConsumo === 'CONSUMO_NORMAL') pontuacaoCriticidade += 10;

    if (custoUnitario > 200) pontuacaoCriticidade += 20;
    else if (custoUnitario > 50) pontuacaoCriticidade += 10;
    else pontuacaoCriticidade += 5;

    let grauCriticidade: 'CRITICO' | 'ALTO' | 'MEDIO' | 'NORMAL' = 'NORMAL';
    if (pontuacaoCriticidade >= 70) grauCriticidade = 'CRITICO';
    else if (pontuacaoCriticidade >= 50) grauCriticidade = 'ALTO';
    else if (pontuacaoCriticidade >= 30) grauCriticidade = 'MEDIO';

    return {
      itemId: item.id,
      codigo: item.codigo,
      descricao: item.descricao,
      categoria: item.categoria,
      estoqueAtual,
      estoqueMinimoAtual,
      estoqueMinimoSugerido,
      motivoSugestao,
      temHistoricoSuficiente: true,
      classificacaoConsumo,
      totalConsumidoGeral,
      consumoMesAtual,
      consumoUltimos3Meses,
      mediaMensalConsumo,
      mediaDiariaConsumo,
      totalSaidasCount,
      ultimaSaidaData: ultimaSaida ? (ultimaSaida.data || ultimaSaida.dataHora.split('T')[0]) : null,
      ultimaSaidaMotivo: ultimaSaida ? (ultimaSaida.motivo || (ultimaSaida.numeroOs ? `O.S #${ultimaSaida.numeroOs}` : null)) : null,
      tendencia,
      tendenciaPercentual,
      sugestaoCompraQtd,
      grauCriticidade,
      pontuacaoCriticidade,
      historicoMensal,
      custoUnitario,
      custoMedio,
      valorTotalEstoque,
    };
  }

  /**
   * Realiza a análise global do catálogo para alimentar Dashboard e Indicadores por Área
   */
  public analisarCatalogoCompleto(area?: AlmoxarifadoArea): AlmoxarifadoAnaliseGeral {
    const itensParaAnalise = this.getItens(area);
    const analises = itensParaAnalise.map(i => this.analisarConsumoItem(i.id));

    const totalValorEstoque = analises.reduce((acc, a) => acc + a.valorTotalEstoque, 0);
    const totalItensAbaixoMinimo = analises.filter(a => a.estoqueAtual <= a.estoqueMinimoAtual && a.estoqueAtual > 0).length;
    const totalItensZerados = analises.filter(a => a.estoqueAtual <= 0).length;

    // Peças Críticas que Merecem Atenção (alto risco de ruptura e/ou alto giro)
    const itensCriticos = [...analises]
      .filter(a => a.estoqueAtual <= a.estoqueMinimoAtual * 1.25 || a.grauCriticidade === 'CRITICO' || a.grauCriticidade === 'ALTO')
      .sort((a, b) => b.pontuacaoCriticidade - a.pontuacaoCriticidade);

    // Itens de Alto Consumo
    const itensAltoConsumo = [...analises]
      .filter(a => a.classificacaoConsumo === 'ALTO_CONSUMO' || a.classificacaoConsumo === 'CONSUMO_MUITO_ALTO')
      .sort((a, b) => b.mediaMensalConsumo - a.mediaMensalConsumo);

    // Itens com Aceleração de Consumo (Tendência de Alta)
    const itensTendenciaAlta = [...analises]
      .filter(a => a.tendencia === 'ALTA')
      .sort((a, b) => b.tendenciaPercentual - a.tendenciaPercentual);

    // Mediana de custo unitário para cruzamento financeiro
    const custosValidos = analises.map(a => a.custoUnitario).filter(c => c > 0).sort((a, b) => a - b);
    const custoMediano = custosValidos.length > 0 ? custosValidos[Math.floor(custosValidos.length / 2)] : 50;

    // Itens Caros de Baixo Giro
    const itensCarosBaixoGiro = [...analises]
      .filter(a => a.custoUnitario >= custoMediano && (a.classificacaoConsumo === 'BAIXO_CONSUMO' || a.classificacaoConsumo === 'DADOS_INSUFICIENTES'))
      .sort((a, b) => b.custoUnitario - a.custoUnitario);

    // Itens Baratos de Alto Giro
    const itensBaratosAltoGiro = [...analises]
      .filter(a => a.custoUnitario < custoMediano && (a.classificacaoConsumo === 'ALTO_CONSUMO' || a.classificacaoConsumo === 'CONSUMO_MUITO_ALTO' || a.classificacaoConsumo === 'CONSUMO_NORMAL'))
      .sort((a, b) => b.mediaMensalConsumo - a.mediaMensalConsumo);

    // Curva ABC de Valor Imobilizado
    const sortedPorValor = [...analises].sort((a, b) => b.valorTotalEstoque - a.valorTotalEstoque);
    let acumulado = 0;
    const classeA: AlmoxarifadoAnaliseItem[] = [];
    const classeB: AlmoxarifadoAnaliseItem[] = [];
    const classeC: AlmoxarifadoAnaliseItem[] = [];

    sortedPorValor.forEach(item => {
      acumulado += item.valorTotalEstoque;
      const pct = totalValorEstoque > 0 ? (acumulado / totalValorEstoque) * 100 : 0;
      if (pct <= 75) classeA.push(item);
      else if (pct <= 92) classeB.push(item);
      else classeC.push(item);
    });

    return {
      itensCriticos,
      itensAltoConsumo,
      itensTendenciaAlta,
      itensCarosBaixoGiro,
      itensBaratosAltoGiro,
      totalValorEstoque,
      totalItensAbaixoMinimo,
      totalItensZerados,
      curvaABC: { classeA, classeB, classeC },
    };
  }

  // --- COMPATIBILIDADE RETROATIVA (Para telas legadas ou DashboardView) ---

  public calcularPosicaoEstoque(): AlmoxarifadoItemEstoque[] {
    return this.itens.map(i => ({
      ...i,
      saldoFisico: i.estoqueAtual,
      saldoDisponivel: i.estoqueAtual,
      estoqueMaximo: i.estoqueMaximo || 0,
      valorTotalEstoque: i.estoqueAtual * (i.custoMedio || i.custoUnitario || 0),
      saldoAtual: i.estoqueAtual,
      valorEmEstoque: i.estoqueAtual * (i.custoMedio || i.custoUnitario || 0),
      totalEntradas: this.movimentacoes.filter(m => m.itemId === i.id && m.tipo === 'ENTRADA').reduce((acc, m) => acc + m.quantidade, 0),
      totalSaidas: this.movimentacoes.filter(m => m.itemId === i.id && m.tipo === 'SAIDA').reduce((acc, m) => acc + m.quantidade, 0),
      curvaABC: (i.estoqueAtual * (i.custoMedio || i.custoUnitario || 0)) > 2000 ? 'A' : (i.estoqueAtual * (i.custoMedio || i.custoUnitario || 0)) > 500 ? 'B' : 'C',
    }));
  }

  public getEntradas(): AlmoxarifadoEntrada[] {
    return this.movimentacoes
      .filter(m => m.tipo === 'ENTRADA')
      .map(m => ({
        id: m.id,
        data: m.data,
        codigoItem: m.codigo,
        descricaoItem: m.descricao,
        quantidade: m.quantidade,
        unidade: 'UN',
        fornecedor: m.fornecedor || 'Geral',
        numeroNotaFiscal: m.documento || '',
        valorUnitario: m.custoUnitario || 0,
        valorTotal: m.valorTotal || 0,
        responsavelRecebimento: m.usuario,
        ...m,
      }));
  }

  public getSaidas(): AlmoxarifadoSaida[] {
    return this.movimentacoes
      .filter(m => m.tipo === 'SAIDA')
      .map(m => ({
        id: m.id,
        data: m.data,
        codigoItem: m.codigo,
        descricaoItem: m.descricao,
        quantidade: m.quantidade,
        destinatario: m.solicitante || 'Manutenção',
        setorDestino: m.destino || 'Fábrica',
        responsavelEntrega: m.usuario,
        motivo: m.motivo || 'Aplicação em O.S',
        custoTotal: m.valorTotal || 0,
        ...m,
      }));
  }

  public async clearAllData(): Promise<void> {
    try {
      localStorage.setItem(LOCAL_STORAGE_PREFIX + 'cleared', 'true');
      localStorage.removeItem(LOCAL_STORAGE_PREFIX + 'itens');
      localStorage.removeItem(LOCAL_STORAGE_PREFIX + 'movimentacoes');
      localStorage.removeItem(LOCAL_STORAGE_PREFIX + 'solicitacoes');

      this.itens = [];
      this.movimentacoes = [];
      this.solicitacoes = [];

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
        deleteCollection(COLS.ITENS),
        deleteCollection(COLS.MOVIMENTACOES),
        deleteCollection(COLS.SOLICITACOES)
      ]);

      this.saveToCache();
      this.notify();
    } catch (err) {
      console.error('[AlmoxarifadoService] Erro ao limpar dados:', err);
    }
  }
}

export const almoxarifadoService = new AlmoxarifadoService();

// Export retrocompatível para substituir almoxarifadoRepo em qualquer arquivo que ainda o importe
export const almoxarifadoRepo = almoxarifadoService;
