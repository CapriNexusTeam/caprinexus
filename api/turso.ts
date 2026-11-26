// api/turso.ts
// Vercel Serverless Function — Backend Seguro Oficial de Conexão com Turso libSQL
// Protege credenciais e isola operações SQL no ambiente do servidor.

import { createClient } from '@libsql/client/web';

export const config = {
  maxDuration: 20
};

const RAW_TURSO_URL = process.env.TURSO_DATABASE_URL || process.env.VITE_TURSO_DATABASE_URL || 'https://capri-nexus-db-wilianjcr.aws-us-east-1.turso.io';
const TURSO_URL = String(RAW_TURSO_URL).replace('libsql://', 'https://');
const TURSO_TOKEN = process.env.TURSO_AUTH_TOKEN || process.env.VITE_TURSO_AUTH_TOKEN || '';

let tursoClient: ReturnType<typeof createClient> | null = null;

function getClient() {
  if (!tursoClient && TURSO_URL && TURSO_TOKEN) {
    try {
      tursoClient = createClient({
        url: TURSO_URL,
        authToken: TURSO_TOKEN
      });
    } catch (err) {
      console.error('[API Turso] Erro ao instanciar cliente Turso no servidor:', err);
    }
  }
  return tursoClient;
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const client = getClient();
  if (!client) {
    return res.status(500).json({ error: 'Configuração do banco Turso indisponível no servidor.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const { action, sql, args = [], statements = [], table, id, payload, userEmail } = body;

    // 1. Execução de instrução SQL parametrizada individual segura
    if (action === 'execute') {
      if (!sql || typeof sql !== 'string') {
        return res.status(400).json({ error: 'Instrução SQL obrigatória.' });
      }
      const result = await client.execute({ sql, args: Array.isArray(args) ? args : [] });
      return res.status(200).json({
        success: true,
        rows: result.rows,
        columns: result.columns,
        rowsAffected: result.rowsAffected
      });
    }

    // 2. Execução de lote de instruções SQL (Batch)
    if (action === 'batch') {
      if (!Array.isArray(statements) || statements.length === 0) {
        return res.status(400).json({ error: 'Lista de statements obrigatória para batch.' });
      }
      const results = await client.batch(statements);
      return res.status(200).json({ success: true, results });
    }

    // 3. Ações rápidas de leitura por tabela
    if (action === 'fetch_table') {
      if (!table) return res.status(400).json({ error: 'Tabela não informada.' });
      const safeTable = String(table).replace(/[^a-zA-Z0-9_]/g, '');
      const limit = Number(body.limit) || 2000;
      const orderColumn = body.orderColumn ? String(body.orderColumn).replace(/[^a-zA-Z0-9_]/g, '') : null;
      const orderDir = body.orderDir === 'ASC' ? 'ASC' : 'DESC';

      let query = `SELECT * FROM ${safeTable}`;
      if (orderColumn) {
        query += ` ORDER BY ${orderColumn} ${orderDir}`;
      }
      query += ` LIMIT ${limit}`;

      const rs = await client.execute({ sql: query, args: [] });
      return res.status(200).json({ success: true, rows: rs.rows });
    }

    // 4. Ações rápidas de exclusão por ID
    if (action === 'delete_by_id') {
      if (!table || !id) return res.status(400).json({ error: 'Tabela e ID obrigatórios.' });
      const safeTable = String(table).replace(/[^a-zA-Z0-9_]/g, '');
      await client.execute({
        sql: `DELETE FROM ${safeTable} WHERE id = ?`,
        args: [String(id)]
      });
      return res.status(200).json({ success: true, deletedId: id });
    }

    return res.status(400).json({ error: `Ação "${action}" não reconhecida.` });
  } catch (err: any) {
    console.error('[API Turso] Erro de execução SQL:', err);
    return res.status(500).json({
      error: err?.message || 'Falha ao executar operação no banco Turso.'
    });
  }
}
