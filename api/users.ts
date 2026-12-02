// api/users.ts
// Vercel Serverless Function — Leitura segura e completa de usuários diretamente do Turso libSQL.

import {
  authenticateAndLoadUser,
  getSharedTursoClient
} from './_lib/authMiddleware.js';

export const config = {
  maxDuration: 15
};

function parseJsonSafe<T>(val: unknown, fallback: T): T {
  let cur: unknown = val;
  for (let i = 0; i < 2; i++) {
    if (typeof cur !== 'string') break;
    const trimmed = cur.trim();
    if (!trimmed) return fallback;
    try {
      cur = JSON.parse(trimmed);
    } catch {
      return fallback;
    }
  }
  if (Array.isArray(fallback)) {
    return (Array.isArray(cur) ? cur : fallback) as T;
  }
  return (cur && typeof cur === 'object' && !Array.isArray(cur) ? cur : fallback) as T;
}

function sanitizeUserRow(row: any) {
  const raw = parseJsonSafe<Record<string, any>>(row?.raw_data, {});
  const cleanRaw = { ...raw };
  delete cleanRaw.password;
  delete cleanRaw.senha;
  delete cleanRaw.passwordHash;
  delete cleanRaw.password_hash;

  const permissions = parseJsonSafe<Record<string, string[]>>(
    row?.permissions_json ?? row?.permissions ?? cleanRaw.permissions,
    {}
  );
  const allowedModules = parseJsonSafe<string[]>(
    row?.allowed_modules ?? cleanRaw.allowedModules,
    []
  );
  const specialCapabilities = parseJsonSafe<string[]>(
    row?.special_capabilities ?? cleanRaw.specialCapabilities,
    []
  );
  const rdvAccess = parseJsonSafe<Record<string, boolean>>(
    row?.rdv_access ?? cleanRaw.rdvAccess,
    {}
  );

  const rawStatus = String(row?.status ?? cleanRaw.status ?? '').trim().toLowerCase();
  const isInactive =
    row?.active === 0 ||
    row?.active === false ||
    cleanRaw.active === false ||
    cleanRaw.ativo === false ||
    rawStatus === 'inativo' ||
    rawStatus === 'bloqueado';

  const normalizedStatus = isInactive
    ? 'Inativo'
    : (rawStatus === 'pending' || rawStatus === 'pendente' || rawStatus === 'aguardando_liberacao'
        ? String(row?.status ?? cleanRaw.status)
        : 'Ativo');

  return {
    ...cleanRaw,
    id: String(row?.id || cleanRaw.id || ''),
    username: String(row?.username || cleanRaw.username || ''),
    email: String(row?.email || cleanRaw.email || ''),
    name: String(row?.name || row?.display_name || cleanRaw.name || ''),
    displayName: String(row?.display_name || row?.name || cleanRaw.displayName || cleanRaw.name || ''),
    role: String(row?.role || cleanRaw.role || 'requester'),
    active: isInactive ? 0 : 1,
    status: normalizedStatus,
    isMaster: Boolean(cleanRaw.isMaster),
    isAdmin: Boolean(cleanRaw.isAdmin),
    permissions,
    allowedModules,
    specialCapabilities,
    rdvAccess,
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
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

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

    const [usersRs, capriRs] = await Promise.all([
      client.execute({ sql: `SELECT * FROM users ORDER BY username ASC`, args: [] }).catch(() => ({ rows: [] })),
      client.execute({ sql: `SELECT * FROM capri_users ORDER BY username ASC`, args: [] }).catch(() => ({ rows: [] }))
    ]);

    const capriByKey = new Map<string, any>();
    for (const cr of capriRs.rows || []) {
      const cid = String((cr as any).id || '').trim().toLowerCase();
      const cuname = String((cr as any).username || '').trim().toLowerCase().replace(/^@+/, '');
      if (cid) capriByKey.set(cid, cr);
      if (cuname) capriByKey.set(`u:${cuname}`, cr);
    }

    const mergedRows: any[] = [];
    const seen = new Set<string>();

    for (const ur of usersRs.rows || []) {
      const uid = String((ur as any).id || '').trim().toLowerCase();
      const uuname = String((ur as any).username || '').trim().toLowerCase().replace(/^@+/, '');
      const capriMatch = (uid && capriByKey.get(uid)) || (uuname && capriByKey.get(`u:${uuname}`)) || {};
      const sanitized = sanitizeUserRow({ ...capriMatch, ...ur });
      mergedRows.push(sanitized);
      if (uid) seen.add(uid);
      if (uuname) seen.add(`u:${uuname}`);
    }

    for (const cr of capriRs.rows || []) {
      const cid = String((cr as any).id || '').trim().toLowerCase();
      const cuname = String((cr as any).username || '').trim().toLowerCase().replace(/^@+/, '');
      if ((cid && seen.has(cid)) || (cuname && seen.has(`u:${cuname}`))) continue;
      mergedRows.push(sanitizeUserRow(cr));
    }

    return res.status(200).json({
      success: true,
      total: mergedRows.length,
      users: mergedRows,
      data: mergedRows
    });
  } catch (error: any) {
    return res.status(500).json({ error: error?.message || 'Erro ao consultar usuários no Turso.' });
  }
}
