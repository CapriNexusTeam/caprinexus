// api/compras-base.ts
// Vercel Serverless Function — Base Compartilhada do Módulo Compras, Suprimentos e Almoxarifado (Entrega 1)

import {
  authenticateAndLoadUser,
  getSharedTursoClient
} from './_lib/authMiddleware.js';

export const config = {
  maxDuration: 20
};

let schemaReadyPromise: Promise<void> | null = null;

async function ensureComprasBaseSchema(client: any): Promise<void> {
  if (schemaReadyPromise) return schemaReadyPromise;
  schemaReadyPromise = (async () => {
    const ddl = [
      `CREATE TABLE IF NOT EXISTS suprimentos_categorias (
        id TEXT PRIMARY KEY,
        nome TEXT NOT NULL,
        prefixo_codigo TEXT NOT NULL,
        unificada_ciclo INTEGER NOT NULL DEFAULT 0,
        ativo INTEGER NOT NULL DEFAULT 1,
        criado_em TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS suprimentos_unidades (
        id TEXT PRIMARY KEY,
        sigla TEXT NOT NULL,
        descricao TEXT NOT NULL,
        ativo INTEGER NOT NULL DEFAULT 1
      )`,
      `CREATE TABLE IF NOT EXISTS suprimentos_materiais (
        id TEXT PRIMARY KEY,
        codigo TEXT NOT NULL UNIQUE,
        tipo_item TEXT NOT NULL,
        caracteristica TEXT DEFAULT '',
        medida TEXT DEFAULT '',
        descricao_padronizada TEXT NOT NULL,
        categoria_id TEXT NOT NULL,
        unidade_base TEXT NOT NULL,
        fator_conversao REAL NOT NULL DEFAULT 1,
        tipo_controle TEXT NOT NULL DEFAULT 'ESTOCAVEL',
        local_padrao TEXT DEFAULT 'Papelaria',
        estoque_minimo REAL NOT NULL DEFAULT 0,
        estoque_maximo REAL NOT NULL DEFAULT 0,
        ponto_reposicao REAL NOT NULL DEFAULT 0,
        critico INTEGER NOT NULL DEFAULT 0,
        ativo INTEGER NOT NULL DEFAULT 1,
        criado_em TEXT NOT NULL,
        atualizado_em TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS suprimentos_fornecedores (
        id TEXT PRIMARY KEY,
        razao_social TEXT NOT NULL,
        nome_fantasia TEXT DEFAULT '',
        cnpj_cpf TEXT DEFAULT '',
        contato_nome TEXT DEFAULT '',
        telefone TEXT DEFAULT '',
        email TEXT DEFAULT '',
        condicao_pagamento TEXT DEFAULT '',
        categorias_json TEXT DEFAULT '[]',
        ativo INTEGER NOT NULL DEFAULT 1,
        criado_em TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS suprimentos_departamentos_cc (
        id TEXT PRIMARY KEY,
        departamento TEXT NOT NULL,
        centro_custo TEXT NOT NULL,
        codigo_cc TEXT NOT NULL,
        aprovador_username TEXT NOT NULL,
        aprovador_nome TEXT NOT NULL,
        ativo INTEGER NOT NULL DEFAULT 1
      )`,
      `CREATE TABLE IF NOT EXISTS suprimentos_parametros (
        codigo TEXT PRIMARY KEY,
        grupo TEXT NOT NULL,
        nome TEXT NOT NULL,
        valor TEXT NOT NULL,
        tipo_dado TEXT NOT NULL DEFAULT 'texto',
        status_validacao TEXT NOT NULL DEFAULT 'Pendente',
        descricao TEXT DEFAULT ''
      )`,
      `CREATE TABLE IF NOT EXISTS suprimentos_motivos (
        id TEXT PRIMARY KEY,
        tipo TEXT NOT NULL,
        descricao TEXT NOT NULL,
        ativo INTEGER NOT NULL DEFAULT 1
      )`
    ];

    for (const sql of ddl) {
      await client.execute({ sql, args: [] });
    }

    const now = new Date().toISOString();
    const seeds: Array<{ sql: string; args: any[] }> = [
      // Categorias iniciais
      { sql: `INSERT OR IGNORE INTO suprimentos_categorias (id, nome, prefixo_codigo, unificada_ciclo, ativo, criado_em) VALUES (?, ?, ?, ?, 1, ?)`, args: ['cat-sac', 'Sacarias', 'SAC', 0, now] },
      { sql: `INSERT OR IGNORE INTO suprimentos_categorias (id, nome, prefixo_codigo, unificada_ciclo, ativo, criado_em) VALUES (?, ?, ?, ?, 1, ?)`, args: ['cat-pap', 'Papelaria', 'PAP', 1, now] },
      { sql: `INSERT OR IGNORE INTO suprimentos_categorias (id, nome, prefixo_codigo, unificada_ciclo, ativo, criado_em) VALUES (?, ?, ?, ?, 1, ?)`, args: ['cat-lim', 'Limpeza', 'LIM', 1, now] },
      { sql: `INSERT OR IGNORE INTO suprimentos_categorias (id, nome, prefixo_codigo, unificada_ciclo, ativo, criado_em) VALUES (?, ?, ?, ?, 1, ?)`, args: ['cat-sup', 'Suprimentos Gerais', 'SUP', 1, now] },
      { sql: `INSERT OR IGNORE INTO suprimentos_categorias (id, nome, prefixo_codigo, unificada_ciclo, ativo, criado_em) VALUES (?, ?, ?, ?, 1, ?)`, args: ['cat-epi', 'EPIs', 'EPI', 1, now] },
      { sql: `INSERT OR IGNORE INTO suprimentos_categorias (id, nome, prefixo_codigo, unificada_ciclo, ativo, criado_em) VALUES (?, ?, ?, ?, 1, ?)`, args: ['cat-man', 'Manutenção e Peças', 'MAN', 0, now] },
      { sql: `INSERT OR IGNORE INTO suprimentos_categorias (id, nome, prefixo_codigo, unificada_ciclo, ativo, criado_em) VALUES (?, ?, ?, ?, 1, ?)`, args: ['cat-srv', 'Serviços', 'SRV', 0, now] },

      // Unidades iniciais
      { sql: `INSERT OR IGNORE INTO suprimentos_unidades (id, sigla, descricao, ativo) VALUES (?, ?, ?, 1)`, args: ['un-un', 'UN', 'Unidade'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_unidades (id, sigla, descricao, ativo) VALUES (?, ?, ?, 1)`, args: ['un-cx', 'CX', 'Caixa'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_unidades (id, sigla, descricao, ativo) VALUES (?, ?, ?, 1)`, args: ['un-pct', 'PCT', 'Pacote'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_unidades (id, sigla, descricao, ativo) VALUES (?, ?, ?, 1)`, args: ['un-fd', 'FD', 'Fardo'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_unidades (id, sigla, descricao, ativo) VALUES (?, ?, ?, 1)`, args: ['un-kg', 'KG', 'Quilograma'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_unidades (id, sigla, descricao, ativo) VALUES (?, ?, ?, 1)`, args: ['un-l', 'L', 'Litro'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_unidades (id, sigla, descricao, ativo) VALUES (?, ?, ?, 1)`, args: ['un-m', 'M', 'Metro'] },

      // Departamentos e Centros de Custo
      { sql: `INSERT OR IGNORE INTO suprimentos_departamentos_cc (id, departamento, centro_custo, codigo_cc, aprovador_username, aprovador_nome, ativo) VALUES (?, ?, ?, ?, ?, ?, 1)`, args: ['cc-adm', 'Administrativo', 'Administração Geral', 'CC-101', 'jessica', 'Jessica'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_departamentos_cc (id, departamento, centro_custo, codigo_cc, aprovador_username, aprovador_nome, ativo) VALUES (?, ?, ?, ?, ?, ?, 1)`, args: ['cc-rh', 'RH', 'Recursos Humanos', 'CC-102', 'jessica', 'Jessica'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_departamentos_cc (id, departamento, centro_custo, codigo_cc, aprovador_username, aprovador_nome, ativo) VALUES (?, ?, ?, ?, ?, ?, 1)`, args: ['cc-opr', 'Operacional', 'Operações e Produção', 'CC-201', 'otavio', 'Otávio'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_departamentos_cc (id, departamento, centro_custo, codigo_cc, aprovador_username, aprovador_nome, ativo) VALUES (?, ?, ?, ?, ?, ?, 1)`, args: ['cc-com', 'Comercial', 'Comercial e Exportação', 'CC-202', 'otavio', 'Otávio'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_departamentos_cc (id, departamento, centro_custo, codigo_cc, aprovador_username, aprovador_nome, ativo) VALUES (?, ?, ?, ?, ?, ?, 1)`, args: ['cc-mkt', 'Marketing', 'Marketing Institucional', 'CC-203', 'otavio', 'Otávio'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_departamentos_cc (id, departamento, centro_custo, codigo_cc, aprovador_username, aprovador_nome, ativo) VALUES (?, ?, ?, ?, ?, ?, 1)`, args: ['cc-arm', 'Armazém', 'Armazém e Rebenefício', 'CC-204', 'otavio', 'Otávio'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_departamentos_cc (id, departamento, centro_custo, codigo_cc, aprovador_username, aprovador_nome, ativo) VALUES (?, ?, ?, ?, ?, ?, 1)`, args: ['cc-qua', 'Qualidade', 'Qualidade e Classificação', 'CC-205', 'otavio', 'Otávio'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_departamentos_cc (id, departamento, centro_custo, codigo_cc, aprovador_username, aprovador_nome, ativo) VALUES (?, ?, ?, ?, ?, ?, 1)`, args: ['cc-log', 'Logística', 'Logística e Expedição', 'CC-206', 'otavio', 'Otávio'] },

      // Parâmetros principais (PAR-01 a PAR-27 — Fonte única alinhada à Seção 1.1 da Fase 3)
    ];

    for (const s of seeds) {
      await client.execute(s);
    }

    const canonicalParametros: Array<[string, string, string, string, string, string, string]> = [
      ['PAR-01', 'Alçadas', 'Valor que exige pré-aprovação do orçamento', '10000', 'moeda', 'Aprovada', 'R$ 10.000,00 (valor estimado total da solicitação).'],
      ['PAR-02', 'Alçadas', 'Aprovadores da pré-aprovação', 'Jéssica e Otávio', 'texto', 'Aprovada', 'Jessica e Otávio (os dois) aprovam solicitações acima de PAR-01.'],
      ['PAR-03', 'Alçadas', 'Aprovador por departamento', 'Jessica: Administrativo, RH; Otávio: Operacional, Comercial, Marketing, Armazém, Qualidade, Logística', 'texto', 'Aprovada', 'Aprovadores designados por departamento (espelhados em Departamentos e CC).'],
      ['PAR-04', 'Cotações', 'Mínimo de cotações', '2', 'numero', 'Aprovada', 'Quantidade mínima de cotações exigidas no processo.'],
      ['PAR-05', 'Cotações', 'Quantidade ideal de cotações (alerta)', '3', 'numero', 'Aprovada', 'Quantidade ideal de cotações para alerta de qualidade da compra.'],
      ['PAR-06', 'Cotações', 'Motivos aceitos para exceção à cotação', 'Fornecedor ou serviço exclusivo; marca específica exigida', 'texto', 'Aprovada', 'Justificativas válidas para compra abaixo do mínimo de cotações (espelhadas em Motivos).'],
      ['PAR-07', 'Ciclo Mensal', 'Calendário da janela', 'Dia 10 ao dia 5 (Fechamento dias 6 a 15)', 'texto', 'Aprovada', 'Solicitação do dia 10 ao dia 5 do mês seguinte; dias 6 a 15 para aprovação, fechamento e recebimento.'],
      ['PAR-08', 'Categorias', 'Categorias unificadas pela compradora', 'Papelaria,Limpeza,Suprimentos Gerais,EPIs', 'lista', 'Aprovada', 'Categorias unificadas no ciclo mensal pela compradora.'],
      ['PAR-09', 'Cotações', 'Base de cálculo da economia', 'Média das cotações válidas', 'texto', 'Aprovada', 'Critério oficial para cálculo da economia obtida na cotação.'],
      ['PAR-10', 'Estoque', 'Locais de estoque', 'Sacarias,Papelaria,EPIs', 'lista', 'Aprovada', 'Locais operacionais de estoque homologados (Sacarias, Papelaria e EPIs).'],
      ['PAR-11', 'Alçadas', 'Aprovação após a cotação acima de PAR-01', 'Aprovador do departamento; volta aos dois se > 10%', 'texto', 'Pendente', '[P1] Aprovador do departamento; retorna aos dois se o valor cotado superar o pré-aprovado em mais de 10%.'],
      ['PAR-12', 'Alçadas', 'Aprovador quando o solicitante é aprovador', 'O outro aprovador', 'texto', 'Pendente', '[P2] Impede autoaprovação direcionando para o outro aprovador.'],
      ['PAR-13', 'Ciclo Mensal', 'Categorias não unificadas fora do ciclo', 'Permitidas a qualquer momento, sem marca de urgência', 'texto', 'Pendente', '[P3] Regra de solicitação para categorias fora do ciclo mensal.'],
      ['PAR-14', 'Estoque', 'Aprovação de retirada no almoxarifado', 'Dispensada; exigida para itens críticos e acima de valor a definir', 'texto', 'Pendente', '[P4] Critério de aprovação para requisições de retirada no almoxarifado.'],
      ['PAR-15', 'Recebimento e NF', 'Quem confere item estocável', 'Almoxarife do local', 'texto', 'Pendente', '[P5] Responsável pela conferência física de itens estocáveis no recebimento.'],
      ['PAR-16', 'Recebimento e NF', 'Tolerância nota x pedido', '2% ou R$ 50,00', 'texto', 'Pendente', '[P6] Margem de divergência tolerada entre Nota Fiscal e Pedido de Compra.'],
      ['PAR-17', 'Orçamento', 'Controle orçamentário', 'Desligado no MVP', 'texto', 'Pendente', '[P7] Controle orçamentário anual por centro de custo.'],
      ['PAR-18', 'Visibilidade', 'Visibilidade de preços para o solicitante', 'Apenas das próprias solicitações', 'texto', 'Pendente', '[P8] Escopo de visualização de valores pelo solicitante.'],
      ['PAR-19', 'Notificações', 'Lembrete ao aprovador', '2 dias úteis sem decisão', 'texto', 'Pendente', 'Prazo para lembrete automático ao aprovador com pendência.'],
      ['PAR-20', 'Estoque', 'Dias para considerar item sem giro', '90', 'numero', 'Pendente', 'Quantidade de dias sem movimentação para sinalizar item sem giro.'],
      ['PAR-21', 'Estoque', 'Margem de segurança', '7 dias (comum) / 15 dias (crítico)', 'texto', 'Pendente', 'Cobertura de segurança para alertas de reposição de estoque.'],
      ['PAR-22', 'Contratos', 'Alertas de vencimento de contrato', '60 e 30 dias', 'texto', 'Pendente', 'Marcos de aviso prévio antes do vencimento de contratos.'],
      ['PAR-23', 'Inteligência', 'Alerta de preço', '10', 'numero', 'Pendente', 'Cotação vencedora acima do último preço ou da média de 6 meses em mais de 10%.'],
      ['PAR-24', 'Inteligência', 'Alta recorrente', '3', 'numero', 'Pendente', 'Quantidade de altas seguidas para sinalização de alta recorrente.'],
      ['PAR-25', 'Inteligência', 'Compra fora do padrão', 'Acima de 3x ou abaixo de 1/3 da mediana do item', 'texto', 'Pendente', 'Critério de detecção de quantidade atípica em relação à mediana.'],
      ['PAR-26', 'Estoque', 'Ajuste de estoque que exige aprovação da Controladoria', 'Todos, até haver um valor definido', 'texto', 'Pendente', 'Regra de alçada da Controladoria para ajustes de inventário/estoque.'],
      ['PAR-27', 'Indicadores', 'Meta de compras urgentes', 'Não definida (indicador sem meta)', 'texto', 'Pendente', 'Indicador acompanhado sem meta fixa no MVP.']
    ];

    for (const [codigo, grupo, nome, valor, tipo_dado, status_validacao, descricao] of canonicalParametros) {
      await client.execute({
        sql: `INSERT OR IGNORE INTO suprimentos_parametros (codigo, grupo, nome, valor, tipo_dado, status_validacao, descricao) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [codigo, grupo, nome, valor, tipo_dado, status_validacao, descricao]
      });
      // Migra registros legados da semente inicial (Bloco 1) cujo nome/significado estava trocado em relação à Fase 3
      await client.execute({
        sql: `UPDATE suprimentos_parametros SET grupo = ?, nome = ?, valor = ?, tipo_dado = ?, status_validacao = ?, descricao = ? WHERE codigo = ? AND nome != ?`,
        args: [grupo, nome, valor, tipo_dado, status_validacao, descricao, codigo, nome]
      });
    }

    const postSeeds: Array<{ sql: string; args: any[] }> = [
      // Motivos iniciais
      { sql: `INSERT OR IGNORE INTO suprimentos_motivos (id, tipo, descricao, ativo) VALUES (?, ?, ?, 1)`, args: ['mot-urg-1', 'URGENCIA', 'Parada iminente de linha ou equipamento'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_motivos (id, tipo, descricao, ativo) VALUES (?, ?, ?, 1)`, args: ['mot-urg-2', 'URGENCIA', 'Risco à segurança ou falta de EPI obrigatório'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_motivos (id, tipo, descricao, ativo) VALUES (?, ?, ?, 1)`, args: ['mot-exc-1', 'EXCECAO_COTACAO', 'Fornecedor exclusivo ou fabricante único'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_motivos (id, tipo, descricao, ativo) VALUES (?, ?, ?, 1)`, args: ['mot-exc-2', 'EXCECAO_COTACAO', 'Contrato vigente com tabela homologada'] },
      { sql: `INSERT OR IGNORE INTO suprimentos_motivos (id, tipo, descricao, ativo) VALUES (?, ?, ?, 1)`, args: ['mot-aju-1', 'AJUSTE_ESTOQUE', 'Divergência apurada em inventário físico'] }
    ];

    for (const s of postSeeds) {
      await client.execute(s);
    }
  })().catch(err => {
    schemaReadyPromise = null;
    throw err;
  });
  return schemaReadyPromise;
}

function canManageComprasBase(user: any): boolean {
  if (!user) return false;
  if (user.isAdmin || user.isMaster) return true;
  const role = String(user.role || '').toLowerCase().trim();
  if (['admin', 'administrador', 'master', 'control', 'controladoria'].includes(role)) return true;
  const allowed = Array.isArray(user.allowedModules) ? user.allowedModules : [];
  if (allowed.includes('compras_suprimentos')) return true;
  const perms = user.permissions?.compras_suprimentos;
  return Array.isArray(perms) && perms.length > 0;
}

async function generateNextMaterialCodigo(client: any, categoriaId: string): Promise<string> {
  const catRes = await client.execute({
    sql: `SELECT prefixo_codigo FROM suprimentos_categorias WHERE id = ? LIMIT 1`,
    args: [categoriaId]
  });
  const prefixo = String(catRes?.rows?.[0]?.prefixo_codigo || 'MAT').toUpperCase().trim();
  const matRes = await client.execute({
    sql: `SELECT codigo FROM suprimentos_materiais WHERE codigo LIKE ?`,
    args: [`${prefixo}-%`]
  });
  let maxSeq = 0;
  for (const row of matRes?.rows || []) {
    const m = String(row.codigo || '').match(/-(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `${prefixo}-${String(maxSeq + 1).padStart(4, '0')}`;
}

export default async function handler(req: any, res: any) {
  const client = getSharedTursoClient();
  if (!client) {
    return res.status(500).json({ error: 'Configuração do banco de dados Turso ausente ou inválida.' });
  }

  try {
    const parsedBody =
      req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE'
        ? typeof req.body === 'string'
          ? JSON.parse(req.body || '{}')
          : req.body || {}
        : {};

    const authedUser = await authenticateAndLoadUser(req, client, parsedBody);
    if (!authedUser) {
      return res.status(401).json({ error: 'Sessão não autenticada ou usuário inativo. Faça login novamente.' });
    }
    if (!canManageComprasBase(authedUser)) {
      return res.status(403).json({ error: 'Sem permissão para acessar Compras e Suprimentos.' });
    }

    await ensureComprasBaseSchema(client);

    if (req.method === 'GET') {
      const [cats, unids, mats, forns, deptos, params, mots] = await Promise.all([
        client.execute({ sql: `SELECT * FROM suprimentos_categorias ORDER BY nome ASC`, args: [] }),
        client.execute({ sql: `SELECT * FROM suprimentos_unidades ORDER BY sigla ASC`, args: [] }),
        client.execute({ sql: `SELECT * FROM suprimentos_materiais ORDER BY codigo ASC`, args: [] }),
        client.execute({ sql: `SELECT * FROM suprimentos_fornecedores ORDER BY razao_social ASC`, args: [] }),
        client.execute({ sql: `SELECT * FROM suprimentos_departamentos_cc ORDER BY departamento ASC`, args: [] }),
        client.execute({ sql: `SELECT * FROM suprimentos_parametros ORDER BY codigo ASC`, args: [] }),
        client.execute({ sql: `SELECT * FROM suprimentos_motivos ORDER BY tipo ASC, descricao ASC`, args: [] })
      ]);

      return res.status(200).json({
        success: true,
        categorias: cats.rows || [],
        unidades: unids.rows || [],
        materiais: mats.rows || [],
        fornecedores: forns.rows || [],
        departamentos: deptos.rows || [],
        parametros: params.rows || [],
        motivos: mots.rows || []
      });
    }

    if (req.method === 'POST' || req.method === 'PUT') {
      const { entity, data } = parsedBody || {};
      if (!entity || !data) {
        return res.status(400).json({ error: 'Parâmetros entity e data são obrigatórios.' });
      }
      const now = new Date().toISOString();

      if (entity === 'material') {
        const id = String(data.id || `mat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
        const codigo = String(data.codigo || '').trim() || await generateNextMaterialCodigo(client, String(data.categoria_id || 'cat-sup'));
        await client.execute({
          sql: `INSERT OR REPLACE INTO suprimentos_materiais (
            id, codigo, tipo_item, caracteristica, medida, descricao_padronizada,
            categoria_id, unidade_base, fator_conversao, tipo_controle, local_padrao,
            estoque_minimo, estoque_maximo, ponto_reposicao, critico, ativo, criado_em, atualizado_em
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            id, codigo, String(data.tipo_item || ''), String(data.caracteristica || ''),
            String(data.medida || ''), String(data.descricao_padronizada || ''),
            String(data.categoria_id || ''), String(data.unidade_base || 'UN'),
            Number(data.fator_conversao || 1), String(data.tipo_controle || 'ESTOCAVEL'),
            String(data.local_padrao || 'Papelaria'), Number(data.estoque_minimo || 0),
            Number(data.estoque_maximo || 0), Number(data.ponto_reposicao || 0),
            data.critico ? 1 : 0, data.ativo === false || data.ativo === 0 ? 0 : 1,
            String(data.criado_em || now), now
          ]
        });
        return res.status(200).json({ success: true, id, codigo });
      }

      if (entity === 'categoria') {
        const id = String(data.id || `cat-${Date.now()}`);
        await client.execute({
          sql: `INSERT OR REPLACE INTO suprimentos_categorias (id, nome, prefixo_codigo, unificada_ciclo, ativo, criado_em) VALUES (?, ?, ?, ?, ?, ?)`,
          args: [
            id, String(data.nome || ''), String(data.prefixo_codigo || '').toUpperCase().slice(0, 5),
            data.unificada_ciclo ? 1 : 0, data.ativo === false || data.ativo === 0 ? 0 : 1,
            String(data.criado_em || now)
          ]
        });
        return res.status(200).json({ success: true, id });
      }

      if (entity === 'unidade') {
        const id = String(data.id || `un-${Date.now()}`);
        await client.execute({
          sql: `INSERT OR REPLACE INTO suprimentos_unidades (id, sigla, descricao, ativo) VALUES (?, ?, ?, ?)`,
          args: [id, String(data.sigla || '').toUpperCase(), String(data.descricao || ''), data.ativo === false || data.ativo === 0 ? 0 : 1]
        });
        return res.status(200).json({ success: true, id });
      }

      if (entity === 'fornecedor') {
        const id = String(data.id || `forn-${Date.now()}`);
        await client.execute({
          sql: `INSERT OR REPLACE INTO suprimentos_fornecedores (id, razao_social, nome_fantasia, cnpj_cpf, contato_nome, telefone, email, condicao_pagamento, categorias_json, ativo, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            id, String(data.razao_social || ''), String(data.nome_fantasia || ''), String(data.cnpj_cpf || ''),
            String(data.contato_nome || ''), String(data.telefone || ''), String(data.email || ''),
            String(data.condicao_pagamento || ''), JSON.stringify(Array.isArray(data.categorias) ? data.categorias : []),
            data.ativo === false || data.ativo === 0 ? 0 : 1, String(data.criado_em || now)
          ]
        });
        return res.status(200).json({ success: true, id });
      }

      if (entity === 'departamento') {
        const id = String(data.id || `cc-${Date.now()}`);
        await client.execute({
          sql: `INSERT OR REPLACE INTO suprimentos_departamentos_cc (id, departamento, centro_custo, codigo_cc, aprovador_username, aprovador_nome, ativo) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [
            id, String(data.departamento || ''), String(data.centro_custo || ''), String(data.codigo_cc || ''),
            String(data.aprovador_username || ''), String(data.aprovador_nome || ''),
            data.ativo === false || data.ativo === 0 ? 0 : 1
          ]
        });
        return res.status(200).json({ success: true, id });
      }

      if (entity === 'parametro') {
        const codigo = String(data.codigo || '').trim();
        if (!codigo) return res.status(400).json({ error: 'Código do parâmetro é obrigatório.' });
        await client.execute({
          sql: `INSERT OR REPLACE INTO suprimentos_parametros (codigo, grupo, nome, valor, tipo_dado, status_validacao, descricao) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          args: [
            codigo, String(data.grupo || 'Geral'), String(data.nome || ''), String(data.valor ?? ''),
            String(data.tipo_dado || 'texto'), String(data.status_validacao || 'Pendente'), String(data.descricao || '')
          ]
        });
        return res.status(200).json({ success: true, codigo });
      }

      if (entity === 'motivo') {
        const id = String(data.id || `mot-${Date.now()}`);
        await client.execute({
          sql: `INSERT OR REPLACE INTO suprimentos_motivos (id, tipo, descricao, ativo) VALUES (?, ?, ?, ?)`,
          args: [id, String(data.tipo || 'URGENCIA'), String(data.descricao || ''), data.ativo === false || data.ativo === 0 ? 0 : 1]
        });
        return res.status(200).json({ success: true, id });
      }

      return res.status(400).json({ error: 'Entidade desconhecida.' });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (err: any) {
    console.error('[API /api/compras-base] Erro:', err);
    return res.status(500).json({ error: err?.message || 'Erro interno ao processar Compras e Suprimentos.' });
  }
}
