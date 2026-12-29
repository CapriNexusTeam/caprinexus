// src/services/comprasBaseService.ts
// Serviço da Base Compartilhada do Módulo Compras, Suprimentos e Almoxarifado (Entrega 1)

export interface SuprimentoCategoria {
  id: string;
  nome: string;
  prefixo_codigo: string;
  unificada_ciclo: number | boolean;
  ativo: number | boolean;
  criado_em?: string;
}

export interface SuprimentoUnidade {
  id: string;
  sigla: string;
  descricao: string;
  ativo: number | boolean;
}

export type TipoControleMaterial = 'ESTOCAVEL' | 'CONSUMO_DIRETO' | 'SERVICO' | 'ATIVO';

export interface SuprimentoMaterial {
  id: string;
  codigo: string;
  tipo_item: string;
  caracteristica: string;
  medida: string;
  descricao_padronizada: string;
  categoria_id: string;
  unidade_base: string;
  fator_conversao: number;
  tipo_controle: TipoControleMaterial;
  local_padrao: string;
  estoque_minimo: number;
  estoque_maximo: number;
  ponto_reposicao: number;
  critico: number | boolean;
  ativo: number | boolean;
  criado_em?: string;
  atualizado_em?: string;
}

export interface SuprimentoFornecedor {
  id: string;
  razao_social: string;
  nome_fantasia: string;
  cnpj_cpf: string;
  contato_nome: string;
  telefone: string;
  email: string;
  condicao_pagamento: string;
  categorias_json?: string;
  categorias?: string[];
  ativo: number | boolean;
  criado_em?: string;
}

export interface SuprimentoDepartamentoCC {
  id: string;
  departamento: string;
  centro_custo: string;
  codigo_cc: string;
  aprovador_username: string;
  aprovador_nome: string;
  ativo: number | boolean;
}

export interface SuprimentoParametro {
  codigo: string;
  grupo: string;
  nome: string;
  valor: string;
  tipo_dado: string;
  status_validacao: 'Aprovada' | 'Pendente' | string;
  descricao: string;
}

export interface SuprimentoMotivo {
  id: string;
  tipo: 'URGENCIA' | 'EXCECAO_COTACAO' | 'AJUSTE_ESTOQUE' | string;
  descricao: string;
  ativo: number | boolean;
}

export interface ComprasBaseSnapshot {
  categorias: SuprimentoCategoria[];
  unidades: SuprimentoUnidade[];
  materiais: SuprimentoMaterial[];
  fornecedores: SuprimentoFornecedor[];
  departamentos: SuprimentoDepartamentoCC[];
  parametros: SuprimentoParametro[];
  motivos: SuprimentoMotivo[];
  source: 'api' | 'local_dev';
}

const DEV_STORAGE_KEY = 'capri_compras_base_dev_v1';

export const DEFAULT_SUPRIMENTOS_PARAMETROS: SuprimentoParametro[] = [
  { codigo: 'PAR-01', grupo: 'Alçadas', nome: 'Valor que exige pré-aprovação do orçamento', valor: '10000', tipo_dado: 'moeda', status_validacao: 'Aprovada', descricao: 'R$ 10.000,00 (valor estimado total da solicitação).' },
  { codigo: 'PAR-02', grupo: 'Alçadas', nome: 'Aprovadores da pré-aprovação', valor: 'Jéssica e Otávio', tipo_dado: 'texto', status_validacao: 'Aprovada', descricao: 'Jessica e Otávio (os dois) aprovam solicitações acima de PAR-01.' },
  { codigo: 'PAR-03', grupo: 'Alçadas', nome: 'Aprovador por departamento', valor: 'Jessica: Administrativo, RH; Otávio: Operacional, Comercial, Marketing, Armazém, Qualidade, Logística', tipo_dado: 'texto', status_validacao: 'Aprovada', descricao: 'Aprovadores designados por departamento (espelhados em Departamentos e CC).' },
  { codigo: 'PAR-04', grupo: 'Cotações', nome: 'Mínimo de cotações', valor: '2', tipo_dado: 'numero', status_validacao: 'Aprovada', descricao: 'Quantidade mínima de cotações exigidas no processo.' },
  { codigo: 'PAR-05', grupo: 'Cotações', nome: 'Quantidade ideal de cotações (alerta)', valor: '3', tipo_dado: 'numero', status_validacao: 'Aprovada', descricao: 'Quantidade ideal de cotações para alerta de qualidade da compra.' },
  { codigo: 'PAR-06', grupo: 'Cotações', nome: 'Motivos aceitos para exceção à cotação', valor: 'Fornecedor ou serviço exclusivo; marca específica exigida', tipo_dado: 'texto', status_validacao: 'Aprovada', descricao: 'Justificativas válidas para compra abaixo do mínimo de cotações (espelhadas em Motivos).' },
  { codigo: 'PAR-07', grupo: 'Ciclo Mensal', nome: 'Calendário da janela', valor: 'Dia 10 ao dia 5 (Fechamento dias 6 a 15)', tipo_dado: 'texto', status_validacao: 'Aprovada', descricao: 'Solicitação do dia 10 ao dia 5 do mês seguinte; dias 6 a 15 para aprovação, fechamento e recebimento.' },
  { codigo: 'PAR-08', grupo: 'Categorias', nome: 'Categorias unificadas pela compradora', valor: 'Papelaria,Limpeza,Suprimentos Gerais,EPIs', tipo_dado: 'lista', status_validacao: 'Aprovada', descricao: 'Categorias unificadas no ciclo mensal pela compradora.' },
  { codigo: 'PAR-09', grupo: 'Cotações', nome: 'Base de cálculo da economia', valor: 'Média das cotações válidas', tipo_dado: 'texto', status_validacao: 'Aprovada', descricao: 'Critério oficial para cálculo da economia obtida na cotação.' },
  { codigo: 'PAR-10', grupo: 'Estoque', nome: 'Locais de estoque', valor: 'Sacarias,Papelaria,EPIs', tipo_dado: 'lista', status_validacao: 'Aprovada', descricao: 'Locais operacionais de estoque homologados (Sacarias, Papelaria e EPIs).' },
  { codigo: 'PAR-11', grupo: 'Alçadas', nome: 'Aprovação após a cotação acima de PAR-01', valor: 'Aprovador do departamento; volta aos dois se > 10%', tipo_dado: 'texto', status_validacao: 'Pendente', descricao: '[P1] Aprovador do departamento; retorna aos dois se o valor cotado superar o pré-aprovado em mais de 10%.' },
  { codigo: 'PAR-12', grupo: 'Alçadas', nome: 'Aprovador quando o solicitante é aprovador', valor: 'O outro aprovador', tipo_dado: 'texto', status_validacao: 'Pendente', descricao: '[P2] Impede autoaprovação direcionando para o outro aprovador.' },
  { codigo: 'PAR-13', grupo: 'Ciclo Mensal', nome: 'Categorias não unificadas fora do ciclo', valor: 'Permitidas a qualquer momento, sem marca de urgência', tipo_dado: 'texto', status_validacao: 'Pendente', descricao: '[P3] Regra de solicitação para categorias fora do ciclo mensal.' },
  { codigo: 'PAR-14', grupo: 'Estoque', nome: 'Aprovação de retirada no almoxarifado', valor: 'Dispensada; exigida para itens críticos e acima de valor a definir', tipo_dado: 'texto', status_validacao: 'Pendente', descricao: '[P4] Critério de aprovação para requisições de retirada no almoxarifado.' },
  { codigo: 'PAR-15', grupo: 'Recebimento e NF', nome: 'Quem confere item estocável', valor: 'Almoxarife do local', tipo_dado: 'texto', status_validacao: 'Pendente', descricao: '[P5] Responsável pela conferência física de itens estocáveis no recebimento.' },
  { codigo: 'PAR-16', grupo: 'Recebimento e NF', nome: 'Tolerância nota x pedido', valor: '2% ou R$ 50,00', tipo_dado: 'texto', status_validacao: 'Pendente', descricao: '[P6] Margem de divergência tolerada entre Nota Fiscal e Pedido de Compra.' },
  { codigo: 'PAR-17', grupo: 'Orçamento', nome: 'Controle orçamentário', valor: 'Desligado no MVP', tipo_dado: 'texto', status_validacao: 'Pendente', descricao: '[P7] Controle orçamentário anual por centro de custo.' },
  { codigo: 'PAR-18', grupo: 'Visibilidade', nome: 'Visibilidade de preços para o solicitante', valor: 'Apenas das próprias solicitações', tipo_dado: 'texto', status_validacao: 'Pendente', descricao: '[P8] Escopo de visualização de valores pelo solicitante.' },
  { codigo: 'PAR-19', grupo: 'Notificações', nome: 'Lembrete ao aprovador', valor: '2 dias úteis sem decisão', tipo_dado: 'texto', status_validacao: 'Pendente', descricao: 'Prazo para lembrete automático ao aprovador com pendência.' },
  { codigo: 'PAR-20', grupo: 'Estoque', nome: 'Dias para considerar item sem giro', valor: '90', tipo_dado: 'numero', status_validacao: 'Pendente', descricao: 'Quantidade de dias sem movimentação para sinalizar item sem giro.' },
  { codigo: 'PAR-21', grupo: 'Estoque', nome: 'Margem de segurança', valor: '7 dias (comum) / 15 dias (crítico)', tipo_dado: 'texto', status_validacao: 'Pendente', descricao: 'Cobertura de segurança para alertas de reposição de estoque.' },
  { codigo: 'PAR-22', grupo: 'Contratos', nome: 'Alertas de vencimento de contrato', valor: '60 e 30 dias', tipo_dado: 'texto', status_validacao: 'Pendente', descricao: 'Marcos de aviso prévio antes do vencimento de contratos.' },
  { codigo: 'PAR-23', grupo: 'Inteligência', nome: 'Alerta de preço', valor: '10', tipo_dado: 'numero', status_validacao: 'Pendente', descricao: 'Cotação vencedora acima do último preço ou da média de 6 meses em mais de 10%.' },
  { codigo: 'PAR-24', grupo: 'Inteligência', nome: 'Alta recorrente', valor: '3', tipo_dado: 'numero', status_validacao: 'Pendente', descricao: 'Quantidade de altas seguidas para sinalização de alta recorrente.' },
  { codigo: 'PAR-25', grupo: 'Inteligência', nome: 'Compra fora do padrão', valor: 'Acima de 3x ou abaixo de 1/3 da mediana do item', tipo_dado: 'texto', status_validacao: 'Pendente', descricao: 'Critério de detecção de quantidade atípica em relação à mediana.' },
  { codigo: 'PAR-26', grupo: 'Estoque', nome: 'Ajuste de estoque que exige aprovação da Controladoria', valor: 'Todos, até haver um valor definido', tipo_dado: 'texto', status_validacao: 'Pendente', descricao: 'Regra de alçada da Controladoria para ajustes de inventário/estoque.' },
  { codigo: 'PAR-27', grupo: 'Indicadores', nome: 'Meta de compras urgentes', valor: 'Não definida (indicador sem meta)', tipo_dado: 'texto', status_validacao: 'Pendente', descricao: 'Indicador acompanhado sem meta fixa no MVP.' }
];

/**
 * Mescla parâmetros vindos do Turso com os padrões de PAR-01 a PAR-27.
 * Nunca sobrescreve nome, valor, grupo, status ou descrição já persistidos no banco.
 */
export function mergeParametrosComPadroes(dbParams: SuprimentoParametro[]): SuprimentoParametro[] {
  const map = new Map<string, SuprimentoParametro>();
  DEFAULT_SUPRIMENTOS_PARAMETROS.forEach(def => map.set(def.codigo, { ...def }));
  (dbParams || []).forEach(p => {
    if (!p?.codigo) return;
    const def = map.get(p.codigo);
    map.set(p.codigo, {
      codigo: p.codigo,
      grupo: p.grupo || def?.grupo || 'Geral',
      nome: p.nome || def?.nome || p.codigo,
      valor: p.valor !== undefined && p.valor !== null && String(p.valor) !== '' ? String(p.valor) : (def?.valor ?? ''),
      tipo_dado: p.tipo_dado || def?.tipo_dado || 'texto',
      status_validacao: p.status_validacao || def?.status_validacao || 'Pendente',
      descricao: p.descricao || def?.descricao || ''
    });
  });
  return Array.from(map.values()).sort((a, b) => a.codigo.localeCompare(b.codigo, 'pt-BR'));
}

const DEFAULT_DEV_SNAPSHOT: Omit<ComprasBaseSnapshot, 'source'> = {
  categorias: [
    { id: 'cat-sac', nome: 'Sacarias', prefixo_codigo: 'SAC', unificada_ciclo: 0, ativo: 1 },
    { id: 'cat-pap', nome: 'Papelaria', prefixo_codigo: 'PAP', unificada_ciclo: 1, ativo: 1 },
    { id: 'cat-lim', nome: 'Limpeza', prefixo_codigo: 'LIM', unificada_ciclo: 1, ativo: 1 },
    { id: 'cat-sup', nome: 'Suprimentos Gerais', prefixo_codigo: 'SUP', unificada_ciclo: 1, ativo: 1 },
    { id: 'cat-epi', nome: 'EPIs', prefixo_codigo: 'EPI', unificada_ciclo: 1, ativo: 1 },
    { id: 'cat-man', nome: 'Manutenção e Peças', prefixo_codigo: 'MAN', unificada_ciclo: 0, ativo: 1 },
    { id: 'cat-srv', nome: 'Serviços', prefixo_codigo: 'SRV', unificada_ciclo: 0, ativo: 1 }
  ],
  unidades: [
    { id: 'un-un', sigla: 'UN', descricao: 'Unidade', ativo: 1 },
    { id: 'un-cx', sigla: 'CX', descricao: 'Caixa', ativo: 1 },
    { id: 'un-pct', sigla: 'PCT', descricao: 'Pacote', ativo: 1 },
    { id: 'un-fd', sigla: 'FD', descricao: 'Fardo', ativo: 1 },
    { id: 'un-kg', sigla: 'KG', descricao: 'Quilograma', ativo: 1 },
    { id: 'un-l', sigla: 'L', descricao: 'Litro', ativo: 1 },
    { id: 'un-m', sigla: 'M', descricao: 'Metro', ativo: 1 }
  ],
  materiais: [],
  fornecedores: [],
  departamentos: [
    { id: 'cc-adm', departamento: 'Administrativo', centro_custo: 'Administração Geral', codigo_cc: 'CC-101', aprovador_username: 'jessica', aprovador_nome: 'Jessica', ativo: 1 },
    { id: 'cc-rh', departamento: 'RH', centro_custo: 'Recursos Humanos', codigo_cc: 'CC-102', aprovador_username: 'jessica', aprovador_nome: 'Jessica', ativo: 1 },
    { id: 'cc-opr', departamento: 'Operacional', centro_custo: 'Operações e Produção', codigo_cc: 'CC-201', aprovador_username: 'otavio', aprovador_nome: 'Otávio', ativo: 1 },
    { id: 'cc-com', departamento: 'Comercial', centro_custo: 'Comercial e Exportação', codigo_cc: 'CC-202', aprovador_username: 'otavio', aprovador_nome: 'Otávio', ativo: 1 },
    { id: 'cc-mkt', departamento: 'Marketing', centro_custo: 'Marketing Institucional', codigo_cc: 'CC-203', aprovador_username: 'otavio', aprovador_nome: 'Otávio', ativo: 1 },
    { id: 'cc-arm', departamento: 'Armazém', centro_custo: 'Armazém e Rebenefício', codigo_cc: 'CC-204', aprovador_username: 'otavio', aprovador_nome: 'Otávio', ativo: 1 },
    { id: 'cc-qua', departamento: 'Qualidade', centro_custo: 'Qualidade e Classificação', codigo_cc: 'CC-205', aprovador_username: 'otavio', aprovador_nome: 'Otávio', ativo: 1 },
    { id: 'cc-log', departamento: 'Logística', centro_custo: 'Logística e Expedição', codigo_cc: 'CC-206', aprovador_username: 'otavio', aprovador_nome: 'Otávio', ativo: 1 }
  ],
  parametros: DEFAULT_SUPRIMENTOS_PARAMETROS,
  motivos: [
    { id: 'mot-urg-1', tipo: 'URGENCIA', descricao: 'Parada iminente de linha ou equipamento', ativo: 1 },
    { id: 'mot-urg-2', tipo: 'URGENCIA', descricao: 'Risco à segurança ou falta de EPI obrigatório', ativo: 1 },
    { id: 'mot-exc-1', tipo: 'EXCECAO_COTACAO', descricao: 'Fornecedor exclusivo ou fabricante único', ativo: 1 },
    { id: 'mot-exc-2', tipo: 'EXCECAO_COTACAO', descricao: 'Contrato vigente com tabela homologada', ativo: 1 },
    { id: 'mot-aju-1', tipo: 'AJUSTE_ESTOQUE', descricao: 'Divergência apurada em inventário físico', ativo: 1 }
  ]
};

export function getComprasAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    if (typeof window === 'undefined') return headers;
    const rawUser = localStorage.getItem('talos_auth_user_v2');
    const token =
      localStorage.getItem('capri_session_token_v1') ||
      localStorage.getItem('capri_auth_token_v1') ||
      localStorage.getItem('talos_auth_token_v2');
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.id) headers['x-user-id'] = String(parsed.id);
      if (parsed?.username) headers['x-username'] = String(parsed.username);
      if (parsed?.email) headers['x-user-email'] = String(parsed.email);
      headers['X-Capri-User'] = encodeURIComponent(JSON.stringify({
        id: parsed?.id || '',
        username: parsed?.username || '',
        email: parsed?.email || '',
        role: parsed?.role || '',
        cargo: parsed?.cargo || '',
        isMaster: Boolean(parsed?.isMaster)
      }));
      if (!headers['Authorization'] && parsed?.sessionToken) {
        headers['Authorization'] = `Bearer ${parsed.sessionToken}`;
      }
    }
  } catch {
    // Silencioso
  }
  return headers;
}

function loadDevSnapshot(): ComprasBaseSnapshot {
  try {
    const raw = localStorage.getItem(DEV_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        categorias: parsed.categorias || DEFAULT_DEV_SNAPSHOT.categorias,
        unidades: parsed.unidades || DEFAULT_DEV_SNAPSHOT.unidades,
        materiais: parsed.materiais || [],
        fornecedores: parsed.fornecedores || [],
        departamentos: parsed.departamentos || DEFAULT_DEV_SNAPSHOT.departamentos,
        parametros: parsed.parametros || DEFAULT_DEV_SNAPSHOT.parametros,
        motivos: parsed.motivos || DEFAULT_DEV_SNAPSHOT.motivos,
        source: 'local_dev'
      };
    }
  } catch {
    // fallback
  }
  return { ...DEFAULT_DEV_SNAPSHOT, source: 'local_dev' };
}

function saveDevSnapshot(snap: Omit<ComprasBaseSnapshot, 'source'>): void {
  try {
    localStorage.setItem(DEV_STORAGE_KEY, JSON.stringify(snap));
  } catch {
    // silencioso
  }
}

export async function fetchComprasBaseSnapshot(): Promise<ComprasBaseSnapshot> {
  try {
    const resp = await fetch('/api/compras-base', {
      method: 'GET',
      headers: getComprasAuthHeaders(),
      cache: 'no-store'
    });
    const contentType = resp.headers.get('content-type') || '';
    if (resp.ok && contentType.includes('application/json')) {
      const json = await resp.json();
      if (json?.success) {
        return {
          categorias: json.categorias || [],
          unidades: json.unidades || [],
          materiais: json.materiais || [],
          fornecedores: json.fornecedores || [],
          departamentos: json.departamentos || [],
          parametros: json.parametros || [],
          motivos: json.motivos || [],
          source: 'api'
        };
      }
    }
    if ((import.meta as any).env?.DEV) {
      return loadDevSnapshot();
    }
    throw new Error(`Falha ao carregar base de compras (${resp.status})`);
  } catch (err) {
    if ((import.meta as any).env?.DEV) {
      return loadDevSnapshot();
    }
    throw err;
  }
}

export type ComprasBaseEntity =
  | 'material'
  | 'categoria'
  | 'unidade'
  | 'fornecedor'
  | 'departamento'
  | 'parametro'
  | 'motivo';

export async function saveComprasBaseEntity(
  entity: ComprasBaseEntity,
  data: Record<string, any>
): Promise<{ success: boolean; id?: string; codigo?: string }> {
  try {
    const resp = await fetch('/api/compras-base', {
      method: 'POST',
      headers: getComprasAuthHeaders(),
      body: JSON.stringify({ entity, data })
    });
    const contentType = resp.headers.get('content-type') || '';
    if (resp.ok && contentType.includes('application/json')) {
      return await resp.json();
    }
    if (!(import.meta as any).env?.DEV) {
      const errBody = contentType.includes('application/json') ? await resp.json().catch(() => ({})) : {};
      throw new Error(errBody?.error || `Erro ao salvar (${resp.status})`);
    }
  } catch (err) {
    if (!(import.meta as any).env?.DEV) throw err;
  }

  // Modo desenvolvimento local (Vite sem serverless /api/*)
  const snap = loadDevSnapshot();
  const now = new Date().toISOString();
  let generatedCode = data.codigo;
  let generatedId = data.id;

  if (entity === 'material') {
    generatedId = generatedId || `mat-${Date.now()}`;
    if (!generatedCode) {
      const cat = snap.categorias.find(c => c.id === data.categoria_id);
      const prefixo = (cat?.prefixo_codigo || 'MAT').toUpperCase();
      let maxSeq = 0;
      snap.materiais.forEach(m => {
        if (m.codigo.startsWith(`${prefixo}-`)) {
          const n = parseInt(m.codigo.split('-')[1] || '0', 10);
          if (n > maxSeq) maxSeq = n;
        }
      });
      generatedCode = `${prefixo}-${String(maxSeq + 1).padStart(4, '0')}`;
    }
    const item: SuprimentoMaterial = {
      ...(data as SuprimentoMaterial),
      id: generatedId,
      codigo: generatedCode,
      criado_em: data.criado_em || now,
      atualizado_em: now
    };
    const idx = snap.materiais.findIndex(m => m.id === generatedId);
    if (idx >= 0) snap.materiais[idx] = item;
    else snap.materiais.push(item);
  } else if (entity === 'categoria') {
    generatedId = generatedId || `cat-${Date.now()}`;
    const item = { ...(data as SuprimentoCategoria), id: generatedId, criado_em: data.criado_em || now };
    const idx = snap.categorias.findIndex(c => c.id === generatedId);
    if (idx >= 0) snap.categorias[idx] = item;
    else snap.categorias.push(item);
  } else if (entity === 'unidade') {
    generatedId = generatedId || `un-${Date.now()}`;
    const item = { ...(data as SuprimentoUnidade), id: generatedId };
    const idx = snap.unidades.findIndex(u => u.id === generatedId);
    if (idx >= 0) snap.unidades[idx] = item;
    else snap.unidades.push(item);
  } else if (entity === 'fornecedor') {
    generatedId = generatedId || `forn-${Date.now()}`;
    const item = { ...(data as SuprimentoFornecedor), id: generatedId, criado_em: data.criado_em || now };
    const idx = snap.fornecedores.findIndex(f => f.id === generatedId);
    if (idx >= 0) snap.fornecedores[idx] = item;
    else snap.fornecedores.push(item);
  } else if (entity === 'departamento') {
    generatedId = generatedId || `cc-${Date.now()}`;
    const item = { ...(data as SuprimentoDepartamentoCC), id: generatedId };
    const idx = snap.departamentos.findIndex(d => d.id === generatedId);
    if (idx >= 0) snap.departamentos[idx] = item;
    else snap.departamentos.push(item);
  } else if (entity === 'parametro') {
    const idx = snap.parametros.findIndex(p => p.codigo === data.codigo);
    if (idx >= 0) snap.parametros[idx] = { ...snap.parametros[idx], ...(data as SuprimentoParametro) };
    else snap.parametros.push(data as SuprimentoParametro);
  } else if (entity === 'motivo') {
    generatedId = generatedId || `mot-${Date.now()}`;
    const item = { ...(data as SuprimentoMotivo), id: generatedId };
    const idx = snap.motivos.findIndex(m => m.id === generatedId);
    if (idx >= 0) snap.motivos[idx] = item;
    else snap.motivos.push(item);
  }

  saveDevSnapshot(snap);
  return { success: true, id: generatedId, codigo: generatedCode };
}

export function buildDescricaoPadronizada(tipo: string, caracteristica: string, medida: string): string {
  return [tipo, caracteristica, medida]
    .map(p => String(p || '').trim())
    .filter(Boolean)
    .join(' — ');
}

export function findSimilarMaterials(
  materiais: SuprimentoMaterial[],
  tipo: string,
  caracteristica: string,
  medida: string,
  ignoreId?: string
): SuprimentoMaterial[] {
  const norm = (s: string) =>
    String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const queryTokens = [norm(tipo), norm(caracteristica), norm(medida)]
    .join(' ')
    .split(/\s+/)
    .filter(t => t.length >= 3);

  if (queryTokens.length === 0) return [];

  return materiais.filter(m => {
    if (ignoreId && m.id === ignoreId) return false;
    const hay = norm(`${m.tipo_item} ${m.caracteristica} ${m.medida} ${m.descricao_padronizada}`);
    const matches = queryTokens.filter(t => hay.includes(t));
    return matches.length >= Math.min(2, queryTokens.length);
  });
}
