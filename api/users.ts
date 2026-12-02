// api/users.ts
// Vercel Serverless Function — Leitura e atualização segura de usuários diretamente no Turso libSQL.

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
  res.setHeader('Access-Control-Allow-Methods', 'GET,PUT,PATCH,POST,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization, X-Capri-User'
  );
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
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

    if (req.method === 'GET') {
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
        const capriMatch = (uid && capriByKey.get(uid)) || (uuname && capriByKey.get(`u:${uuname}`)) || null;
        // Prioriza a linha atualizada mais recentemente entre users e capri_users
        const combined = capriMatch
          ? (String(capriMatch.updated_at || '') >= String((ur as any).updated_at || '')
              ? { ...ur, ...capriMatch }
              : { ...capriMatch, ...ur })
          : ur;
        mergedRows.push(sanitizeUserRow(combined));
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
    }

    if (req.method === 'PUT' || req.method === 'PATCH' || req.method === 'POST') {
      if (!verifiedUser.isAdmin && !verifiedUser.isMaster) {
        return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem editar usuários.' });
      }

      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const targetId = String(body.id || body.targetUserId || req.query?.id || '').trim();
      const targetUsername = String(body.username || '').trim().toLowerCase().replace(/^@+/, '');

      if (!targetId && !targetUsername) {
        return res.status(400).json({ error: 'ID ou username do usuário é obrigatório para atualização.' });
      }

      const existingRs = await client.execute({
        sql: `
          SELECT * FROM users
          WHERE (? != '' AND id = ?)
             OR (? != '' AND LOWER(REPLACE(TRIM(username), '@', '')) = ?)
          LIMIT 1
        `,
        args: [targetId, targetId, targetUsername, targetUsername]
      });
      const existingRow: any = existingRs.rows?.[0] || {};
      const resolvedId = String(existingRow?.id || targetId || `user_${targetUsername}`);
      const resolvedUsername = String(existingRow?.username || targetUsername || resolvedId).trim().toLowerCase().replace(/^@+/, '');
      const existingRaw = parseJsonSafe<Record<string, any>>(existingRow?.raw_data, {});
      const nowIso = new Date().toISOString();

      const nextActive = body.active !== undefined
        ? (body.active === false || body.active === 0 ? 0 : 1)
        : (body.status !== undefined
            ? (String(body.status).trim().toLowerCase() === 'inativo' ? 0 : 1)
            : (existingRow?.active === 0 ? 0 : 1));
      const nextStatus = nextActive === 1 ? 'Ativo' : 'Inativo';
      const nextRole = String(body.role ?? existingRow?.role ?? 'operador').trim() || 'operador';
      const nextName = String(body.name ?? existingRow?.name ?? resolvedUsername).trim();
      const nextEmail = String(body.email ?? existingRow?.email ?? `${resolvedUsername}@caprinexus.local`).trim().toLowerCase();
      const nextPerms = body.permissions !== undefined
        ? body.permissions
        : parseJsonSafe<Record<string, string[]>>(existingRow?.permissions_json ?? existingRaw.permissions, {});
      const nextAllowed = Array.isArray(body.allowedModules)
        ? body.allowedModules
        : parseJsonSafe<string[]>(existingRaw.allowedModules, Object.keys(nextPerms || {}));
      const nextCaps = Array.isArray(body.specialCapabilities)
        ? body.specialCapabilities
        : parseJsonSafe<string[]>(existingRaw.specialCapabilities, []);
      const nextRdv = body.rdvAccess && typeof body.rdvAccess === 'object'
        ? body.rdvAccess
        : parseJsonSafe<Record<string, boolean>>(existingRaw.rdvAccess, {});
      const nextIsMaster = resolvedUsername === 'developments' ? true : Boolean(body.isMaster === true && resolvedUsername !== 'wilianjcr');

      const mergedRaw = {
        ...existingRaw,
        id: resolvedId,
        username: resolvedUsername,
        email: nextEmail,
        name: nextName,
        displayName: nextName,
        role: nextRole,
        active: nextActive === 1,
        ativo: nextActive === 1,
        status: nextStatus,
        isMaster: nextIsMaster,
        isAdmin: nextRole === 'admin',
        useCustomPermissions: true,
        permissions: nextPerms,
        allowedModules: nextAllowed,
        specialCapabilities: nextCaps,
        rdvAccess: nextRdv,
        updatedAt: nowIso
      };
      delete mergedRaw.password;
      delete mergedRaw.senha;
      const rawJson = JSON.stringify(mergedRaw);

      await client.execute({
        sql: `
          INSERT INTO users (id, username, email, name, role, active, permissions_json, raw_data, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            email = excluded.email,
            name = excluded.name,
            role = excluded.role,
            active = excluded.active,
            permissions_json = excluded.permissions_json,
            raw_data = excluded.raw_data,
            updated_at = excluded.updated_at
        `,
        args: [resolvedId, resolvedUsername, nextEmail, nextName, nextRole, nextActive, JSON.stringify(nextPerms || {}), rawJson, nowIso]
      });

      await client.execute({
        sql: `
          UPDATE capri_users
          SET email = ?, name = ?, display_name = ?, role = ?, status = ?,
              use_custom_permissions = 1, allowed_modules = ?, special_capabilities = ?,
              permissions = ?, rdv_access = ?, raw_data = ?, updated_at = ?
          WHERE id = ? OR LOWER(REPLACE(TRIM(username), '@', '')) = ?
        `,
        args: [
          nextEmail, nextName, nextName, nextRole, nextStatus,
          JSON.stringify(nextAllowed || []), JSON.stringify(nextCaps || []),
          JSON.stringify(nextPerms || {}), JSON.stringify(nextRdv || {}), rawJson, nowIso,
          resolvedId, resolvedUsername
        ]
      });

      return res.status(200).json({ success: true, user: sanitizeUserRow(mergedRaw) });
    }

    return res.status(405).json({ error: 'Método não permitido. Use GET, PUT, PATCH ou POST.' });
  } catch (error: any) {
    return res.status(500).json({ error: error?.message || 'Erro ao processar usuários no Turso.' });
  }
}
