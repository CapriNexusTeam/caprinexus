// api/users.ts
// Vercel Serverless Function — Leitura segura de usuários diretamente do Turso libSQL.

import {
  authenticateAndLoadUser,
  getSharedTursoClient
} from './_lib/authMiddleware.js';

export const config = {
  maxDuration: 15
};

function sanitizeUserRow(row: any) {
  let raw: Record<string, any> = {};
  if (row?.raw_data) {
    try {
      raw = JSON.parse(String(row.raw_data));
    } catch {}
  }
  const cleanRaw = { ...raw };
  delete cleanRaw.password;
  delete cleanRaw.senha;
  delete cleanRaw.passwordHash;
  delete cleanRaw.password_hash;

  let permissions = cleanRaw.permissions || {};
  if (typeof row?.permissions_json === 'string' && row.permissions_json.trim()) {
    try {
      permissions = JSON.parse(row.permissions_json);
    } catch {}
  } else if (typeof row?.permissions === 'string' && row.permissions.trim()) {
    try {
      permissions = JSON.parse(row.permissions);
    } catch {}
  }

  return {
    id: String(row?.id || cleanRaw.id || ''),
    username: String(row?.username || cleanRaw.username || ''),
    email: String(row?.email || cleanRaw.email || ''),
    name: String(row?.name || row?.display_name || cleanRaw.name || ''),
    role: String(row?.role || cleanRaw.role || 'requester'),
    active: row?.active !== undefined ? Boolean(row.active) : String(row?.status || '').toLowerCase() !== 'inativo',
    isMaster: Boolean(cleanRaw.isMaster),
    isAdmin: Boolean(cleanRaw.isAdmin),
    permissions,
    allowedModules: Array.isArray(cleanRaw.allowedModules) ? cleanRaw.allowedModules : [],
    updatedAt: String(row?.updated_at || cleanRaw.updatedAt || '')
  };
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization, X-Capri-User'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método não permitido. Use GET.' });
  }

  const client = getSharedTursoClient();
  if (!client) {
    return res.status(500).json({ error: 'Configuração do banco Turso indisponível no servidor.' });
  }

  try {
    const verifiedUser = await authenticateAndLoadUser(req, client);
    if (!verifiedUser) {
      return res.status(401).json({ error: 'Sessão não autenticada. Faça login novamente.' });
    }

    const rs = await client.execute({
      sql: `SELECT id, username, email, name, role, active, permissions_json, raw_data, updated_at FROM users ORDER BY username ASC`,
      args: []
    });

    const users = (rs.rows || []).map(sanitizeUserRow);
    return res.status(200).json({ success: true, total: users.length, users });
  } catch (error: any) {
    return res.status(500).json({ error: error?.message || 'Erro ao consultar usuários no Turso.' });
  }
}
