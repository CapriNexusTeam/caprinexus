// api/turso.ts
// Vercel Serverless Function — Backend Seguro Oficial de Conexão com Turso libSQL
// Protege credenciais e isola operações SQL no ambiente do servidor.

import { createClient } from '@libsql/client/web';

export const config = {
  maxDuration: 20
};

const RAW_TURSO_URL =
  process.env.TURSO_DATABASE_URL ||
  process.env.NEW_TURSO_DATABASE_URL ||
  process.env.VITE_TURSO_DATABASE_URL ||
  'https://capri-nexus-db-wilianjcr.aws-us-east-1.turso.io';
const TURSO_URL = String(RAW_TURSO_URL).replace('libsql://', 'https://');
const TURSO_TOKEN =
  process.env.TURSO_AUTH_TOKEN ||
  process.env.NEW_TURSO_AUTH_TOKEN ||
  process.env.VITE_TURSO_AUTH_TOKEN ||
  '';

const ALL_CHECKLIST_ACESSOS = ['portaria', 'balanca', 'armazem', 'qualidade', 'logistica'] as const;

interface VerifiedUserAuth {
  uid: string;
  email: string;
  username: string;
  role: string;
  isAdmin: boolean;
  allowedAcessos: string[];
}

function normalizeIdentityText(value: unknown): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const ADMIN_ROLES = new Set([
  'admin',
  'adm',
  'adm master',
  'admin master',
  'administrador',
  'super_admin',
  'superadmin',
  'super admin',
  'master'
]);

const ADMIN_USERNAMES = new Set([
  'wilianjcr',
  'wilian',
  'pedro.silverio',
  'sergioti',
  'admin',
  'administrador'
]);

const ADMIN_EMAILS = new Set([
  'wilian@capricorniocoffees.com.br',
  'wilianjcr@caprinexus.local',
  'sergioti@caprinexus.local',
  'pedro.silverio@caprinexus.local',
  'pedro.silverio@capricorniocoffees.com.br'
]);

function verifyRequestUser(req: any, body?: any): VerifiedUserAuth | null {
  try {
    let userCtx: any = null;

    const rawHeader = req.headers?.['x-capri-user'] || req.headers?.['X-Capri-User'];
    if (typeof rawHeader === 'string' && rawHeader.trim()) {
      userCtx = JSON.parse(decodeURIComponent(rawHeader));
    } else if (body?.userContext && typeof body.userContext === 'object') {
      userCtx = body.userContext;
    } else if (typeof body?.userEmail === 'string' && body.userEmail.trim()) {
      userCtx = { email: body.userEmail };
    }

    if (!userCtx || typeof userCtx !== 'object') return null;

    const uid = String(userCtx.id || '').trim();
    const email = normalizeIdentityText(userCtx.email);
    const username = normalizeIdentityText(userCtx.username);
    const role = normalizeIdentityText(userCtx.role);
    const isMaster = Boolean(userCtx.isMaster);
    const permissions = (userCtx.permissions && typeof userCtx.permissions === 'object') ? userCtx.permissions : {};
    const allowedModules = Array.isArray(userCtx.allowedModules) ? userCtx.allowedModules : [];

    const isAdmin =
      ADMIN_ROLES.has(role) ||
      isMaster ||
      ADMIN_USERNAMES.has(username) ||
      ADMIN_EMAILS.has(email) ||
      idIsAdmin(uid);

    if (isAdmin) {
      return { uid, email, username, role: 'admin', isAdmin: true, allowedAcessos: [...ALL_CHECKLIST_ACESSOS] };
    }

    const acessos = new Set<string>();
    if (ALL_CHECKLIST_ACESSOS.includes(role as any)) acessos.add(role);
    for (const ac of ALL_CHECKLIST_ACESSOS) {
      const key = `patio_checklist_${ac}`;
      if ((Array.isArray(permissions[key]) && permissions[key].length > 0) || allowedModules.includes(key)) {
        acessos.add(ac);
      }
    }

    return { uid, email, username, role, isAdmin: false, allowedAcessos: Array.from(acessos) };
  } catch {
    return null;
  }
}

function idIsAdmin(uid: string): boolean {
  const cleanId = normalizeIdentityText(uid);
  return cleanId === 'master_wilian_admin' || cleanId === 'user_pedro_silverio' || cleanId === 'user_sergio_ti';
}

function extractChecklistAcessoFromArgs(args: any[]): string {
  if (!Array.isArray(args)) return '';
  if (typeof args[2] === 'string' && ALL_CHECKLIST_ACESSOS.includes(args[2].toLowerCase() as any)) {
    return args[2].toLowerCase();
  }
  for (const arg of args) {
    if (typeof arg === 'string' && arg.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(arg);
        if (parsed && typeof parsed.acesso === 'string') {
          return parsed.acesso.toLowerCase().trim();
        }
      } catch (_) { }
    }
  }
  return '';
}

function filterChecklistRowsForUser(rows: any[], allowedAcessos: string[]): any[] {
  return rows.filter(row => {
    let acesso = typeof row?.acesso === 'string' ? row.acesso.toLowerCase().trim() : '';
    if (!acesso && row?.raw_data) {
      try {
        const parsed = JSON.parse(String(row.raw_data));
        acesso = String(parsed?.acesso || '').toLowerCase().trim();
      } catch (_) { }
    }
    return Boolean(acesso && allowedAcessos.includes(acesso));
  });
}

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
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization, X-Capri-User'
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
    const queryCollection = typeof req.query?.collection === 'string' ? req.query.collection : '';
    const action = req.method === 'GET' && queryCollection ? 'fetch_collection' : body.action;
    const { sql, args = [], statements = [], table, id } = body;

    // 0. Leitura direta da tabela unificada capri_collection_docs (com parse de raw_data)
    if (action === 'fetch_collection') {
      const targetCollection = String(body.collection || queryCollection || '').replace(/[^a-zA-Z0-9_]/g, '');
      if (!targetCollection) {
        return res.status(400).json({ error: 'Nome da coleção obrigatório.' });
      }

      let verifiedUser: VerifiedUserAuth | null = null;
      if (targetCollection === 'patio_checklists') {
        verifiedUser = verifyRequestUser(req, body);
        if (!verifiedUser) {
          return res.status(401).json({ error: 'Autenticação obrigatória para consultar checklists.' });
        }
        if (!verifiedUser.isAdmin && verifiedUser.allowedAcessos.length === 0) {
          return res.status(403).json({ error: 'Acesso negado (403): Sem permissão para visualizar checklists.' });
        }
      }

      const limit = Math.min(Number(body.limit) || 5000, 10000);
      try {
        const rs = await client.execute({
          sql: `
            SELECT doc_id, area, status, created_at, updated_at, raw_data
            FROM capri_collection_docs
            WHERE collection_name = ?
            ORDER BY updated_at DESC, doc_id ASC
            LIMIT ?
          `,
          args: [targetCollection, limit]
        });

        let parsedRows = (rs.rows || []).map((row: any) => {
          let parsed: Record<string, any> = {};
          if (row.raw_data) {
            try {
              parsed = JSON.parse(String(row.raw_data));
            } catch (_) {}
          }
          return {
            ...parsed,
            id: parsed.id ?? String(row.doc_id || ''),
            ...(row.area && !parsed.area ? { area: String(row.area) } : {}),
            ...(row.status && !parsed.status ? { status: String(row.status) } : {}),
            ...(row.created_at && !parsed.createdAt ? { createdAt: String(row.created_at) } : {}),
            ...(row.updated_at && !parsed.updatedAt ? { updatedAt: String(row.updated_at) } : {})
          };
        });

        if (targetCollection === 'patio_checklists' && verifiedUser && !verifiedUser.isAdmin) {
          parsedRows = filterChecklistRowsForUser(parsedRows, verifiedUser.allowedAcessos);
        }

        return res.status(200).json({ success: true, rows: parsedRows });
      } catch (errColl: any) {
        const msg = String(errColl?.message || '');
        if (msg.toLowerCase().includes('no such table')) {
          return res.status(200).json({ success: true, rows: [] });
        }
        throw errColl;
      }
    }

    // 1. Execução de instrução SQL parametrizada individual segura
    if (action === 'execute') {
      if (!sql || typeof sql !== 'string') {
        return res.status(400).json({ error: 'Instrução SQL obrigatória.' });
      }

      const lowerSql = sql.toLowerCase();
      const touchesChecklists = lowerSql.includes('patio_checklists');
      const isDdl = /^\s*create\s+(table|index)\s+if\s+not\s+exists/i.test(sql);

      let verifiedUser: VerifiedUserAuth | null = null;
      if (touchesChecklists && !isDdl) {
        verifiedUser = verifyRequestUser(req, body);
        if (!verifiedUser) {
          return res.status(401).json({ error: 'Autenticação obrigatória para acessar checklists do pátio.' });
        }
        if (/^\s*delete\s+/i.test(sql) && !verifiedUser.isAdmin) {
          return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem excluir checklists.' });
        }
        if (/^\s*(insert|replace|update)\s+/i.test(sql) && !verifiedUser.isAdmin) {
          const targetAcesso = extractChecklistAcessoFromArgs(args);
          if (!targetAcesso || !verifiedUser.allowedAcessos.includes(targetAcesso)) {
            return res.status(403).json({ error: `Acesso negado (403): Seu perfil não possui permissão para gravar ou editar checklists do setor "${targetAcesso || 'desconhecido'}".` });
          }
        }
        if (/^\s*select\s+/i.test(sql) && !verifiedUser.isAdmin && verifiedUser.allowedAcessos.length === 0) {
          return res.status(403).json({ error: 'Acesso negado (403): Seu perfil não possui permissão para visualizar checklists do pátio.' });
        }
      }

      const result = await client.execute({ sql, args: Array.isArray(args) ? args : [] });
      let rows = result.rows;
      if (touchesChecklists && !isDdl && verifiedUser && !verifiedUser.isAdmin && /^\s*select\s+/i.test(sql)) {
        rows = filterChecklistRowsForUser(rows, verifiedUser.allowedAcessos);
      }

      return res.status(200).json({
        success: true,
        rows,
        columns: result.columns,
        rowsAffected: result.rowsAffected
      });
    }

    // 2. Execução de lote de instruções SQL (Batch)
    if (action === 'batch') {
      if (!Array.isArray(statements) || statements.length === 0) {
        return res.status(400).json({ error: 'Lista de statements obrigatória para batch.' });
      }
      const checklistStatements = statements.filter((s: any) => {
        const sSql = String(typeof s === 'string' ? s : s?.sql || '');
        return sSql.toLowerCase().includes('patio_checklists') && !/^\s*create\s+(table|index)\s+if\s+not\s+exists/i.test(sSql);
      });
      if (checklistStatements.length > 0) {
        const verifiedUser = verifyRequestUser(req, body);
        if (!verifiedUser) {
          return res.status(401).json({ error: 'Autenticação obrigatória para operar checklists do pátio.' });
        }
        if (!verifiedUser.isAdmin) {
          for (const st of checklistStatements) {
            const sSql = String(typeof st === 'string' ? st : st?.sql || '');
            const sArgs = typeof st === 'string' ? [] : (st?.args || []);
            if (/^\s*delete\s+/i.test(sSql)) {
              return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem excluir checklists.' });
            }
            if (/^\s*(insert|replace|update)\s+/i.test(sSql)) {
              const targetAcesso = extractChecklistAcessoFromArgs(sArgs);
              if (!targetAcesso || !verifiedUser.allowedAcessos.includes(targetAcesso)) {
                return res.status(403).json({ error: `Acesso negado (403): Sem permissão para editar checklist de "${targetAcesso || 'desconhecido'}".` });
              }
            }
          }
        }
      }
      const results = await client.batch(statements);
      return res.status(200).json({ success: true, results });
    }

    // 3. Ações rápidas de leitura por tabela
    if (action === 'fetch_table') {
      if (!table) return res.status(400).json({ error: 'Tabela não informada.' });
      const safeTable = String(table).replace(/[^a-zA-Z0-9_]/g, '');
      let verifiedUser: VerifiedUserAuth | null = null;
      if (safeTable === 'patio_checklists') {
        verifiedUser = verifyRequestUser(req, body);
        if (!verifiedUser) {
          return res.status(401).json({ error: 'Autenticação obrigatória para consultar checklists.' });
        }
        if (!verifiedUser.isAdmin && verifiedUser.allowedAcessos.length === 0) {
          return res.status(403).json({ error: 'Acesso negado (403): Sem permissão para visualizar checklists.' });
        }
      }
      const limit = Number(body.limit) || 2000;
      const orderColumn = body.orderColumn ? String(body.orderColumn).replace(/[^a-zA-Z0-9_]/g, '') : null;
      const orderDir = body.orderDir === 'ASC' ? 'ASC' : 'DESC';

      let query = `SELECT * FROM ${safeTable}`;
      if (orderColumn) {
        query += ` ORDER BY ${orderColumn} ${orderDir}`;
      }
      query += ` LIMIT ${limit}`;

      const rs = await client.execute({ sql: query, args: [] });
      const rows = (safeTable === 'patio_checklists' && verifiedUser && !verifiedUser.isAdmin)
        ? filterChecklistRowsForUser(rs.rows, verifiedUser.allowedAcessos)
        : rs.rows;
      return res.status(200).json({ success: true, rows });
    }

    // 4. Ações rápidas de exclusão por ID
    if (action === 'delete_by_id') {
      if (!table || !id) return res.status(400).json({ error: 'Tabela e ID obrigatórios.' });
      const safeTable = String(table).replace(/[^a-zA-Z0-9_]/g, '');
      if (safeTable === 'patio_checklists') {
        const verifiedUser = verifyRequestUser(req, body);
        if (!verifiedUser) {
          return res.status(401).json({ error: 'Autenticação obrigatória.' });
        }
        if (!verifiedUser.isAdmin) {
          return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem excluir checklists.' });
        }
      }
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
