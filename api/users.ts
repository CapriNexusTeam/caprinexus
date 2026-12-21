// api/users.ts
// Vercel Serverless Function — Leitura e atualização segura de usuários diretamente no Turso libSQL.

import {
  authenticateAndLoadUser,
  getSharedTursoClient,
  hasModuleAccess,
  normalizeAuthText,
  parseRequestJsonBody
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
  const rawAllowedModules = parseJsonSafe<string[]>(
    row?.allowed_modules ?? cleanRaw.allowedModules ?? cleanRaw.modules,
    []
  );
  const permKeys = Object.keys(permissions || {}).filter(
    k => Array.isArray(permissions[k]) && permissions[k].length > 0
  );
  const allowedModules = Array.from(new Set([...rawAllowedModules, ...permKeys]));
  const specialCapabilities = Array.from(new Set(
    parseJsonSafe<string[]>(
      row?.special_capabilities ??
        row?.approvals ??
        cleanRaw.specialCapabilities ??
        cleanRaw.approvals ??
        cleanRaw.aprovacoes ??
        cleanRaw.approvalModules,
      []
    )
      .map(item => String(item || '').trim())
      .filter(Boolean)
  ));
  const rdvAccess = parseJsonSafe<Record<string, boolean>>(
    row?.rdv_access ?? cleanRaw.rdvAccess,
    {}
  );

  const rawStatus = String(row?.status ?? cleanRaw.status ?? '').trim().toLowerCase();
  const isPending =
    rawStatus === 'pending' ||
    rawStatus === 'pendente' ||
    rawStatus === 'aguardando_liberacao';
  const isInactive =
    !isPending && (
      row?.active === 0 ||
      row?.active === false ||
      cleanRaw.active === false ||
      cleanRaw.ativo === false ||
      rawStatus === 'inativo' ||
      rawStatus === 'bloqueado'
    );

  const normalizedStatus = isPending
    ? String(row?.status ?? cleanRaw.status ?? 'Pendente')
    : isInactive
      ? 'Inativo'
      : 'Ativo';

  return {
    ...cleanRaw,
    id: String(row?.id || cleanRaw.id || row?.username || cleanRaw.username || row?.email || cleanRaw.email || ''),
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
    modules: allowedModules,
    specialCapabilities,
    approvals: specialCapabilities,
    rdvAccess,
    updatedAt: String(row?.updated_at || cleanRaw.updatedAt || '')
  };
}

let approvalColumnsEnsured = false;

async function ensureApprovalColumns(client: any): Promise<void> {
  if (approvalColumnsEnsured) return;
  const alterStatements = [
    'ALTER TABLE users ADD COLUMN special_capabilities TEXT',
    'ALTER TABLE users ADD COLUMN approvals TEXT',
    'ALTER TABLE capri_users ADD COLUMN approvals TEXT'
  ];
  for (const sql of alterStatements) {
    try {
      await client.execute({ sql, args: [] });
    } catch {
      // Coluna já existe ou tabela ainda não criada — ignorado de forma idempotente
    }
  }
  approvalColumnsEnsured = true;
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,PUT,PATCH,POST,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization, X-Capri-User, x-user-id, x-username, x-user-email'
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
    await ensureApprovalColumns(client);
    let parsedBody: Record<string, any> | undefined = undefined;
    if (req.method === 'PUT' || req.method === 'PATCH' || req.method === 'POST') {
      const bodyResult = parseRequestJsonBody(req.body);
      if (!bodyResult.ok) {
        return res.status(400).json({ error: bodyResult.error });
      }
      parsedBody = bodyResult.data;
    }
    let verifiedUser = await authenticateAndLoadUser(req, client, parsedBody);

    // Fallback apenas quando não há sessão Bearer válida (transição de sessões legadas no navegador),
    // nunca permitindo que um usuário autenticado não-admin sobrescreva sua identidade via header.
    if (!verifiedUser && req.method !== 'GET') {
      const noAuthReq = { ...req, headers: { ...(req.headers || {}), authorization: '', Authorization: '' } };
      const fallbackUser = await authenticateAndLoadUser(noAuthReq, client, parsedBody);
      if (fallbackUser && (fallbackUser.isAdmin || fallbackUser.isMaster)) {
        verifiedUser = fallbackUser;
      }
    }

    if (!verifiedUser) {
      return res.status(401).json({ error: 'Sessão não autenticada ou expirada. Faça login novamente.' });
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
        if (cid) seen.add(cid);
        if (cuname) seen.add(`u:${cuname}`);
      }

      try {
        const docsRs = await client.execute({
          sql: `SELECT doc_id, raw_data FROM capri_collection_docs WHERE collection_name = 'users'`,
          args: []
        });
        for (const row of docsRs.rows || []) {
          try {
            const parsed = (row as any).raw_data ? JSON.parse(String((row as any).raw_data)) : {};
            const docId = String(parsed.id || (row as any).doc_id || '').trim();
            const did = docId.toLowerCase();
            const duname = String(parsed.username || '').trim().toLowerCase().replace(/^@+/, '');
            if ((did && seen.has(did)) || (duname && seen.has(`u:${duname}`))) continue;
            mergedRows.push(sanitizeUserRow({ ...parsed, id: docId }));
            if (did) seen.add(did);
            if (duname) seen.add(`u:${duname}`);
          } catch { }
        }
      } catch { }

      const validUsers = mergedRows.filter(u => Boolean(u && u.id));

      return res.status(200).json({
        success: true,
        total: validUsers.length,
        users: validUsers,
        data: validUsers
      });
    }

    if (req.method === 'PUT' || req.method === 'PATCH' || req.method === 'POST') {
      const canManageUsers =
        verifiedUser.isAdmin ||
        verifiedUser.isMaster ||
        hasModuleAccess(verifiedUser, 'user_management');
      if (!canManageUsers) {
        console.warn('[API /api/users] 403 Forbidden:', {
          id: verifiedUser.id,
          username: verifiedUser.username,
          email: verifiedUser.email,
          role: verifiedUser.role,
          isAdmin: verifiedUser.isAdmin,
          isMaster: verifiedUser.isMaster,
          allowedModules: verifiedUser.allowedModules
        });
        return res.status(403).json({
          error: `Acesso negado (403): Apenas administradores podem editar usuários. (caller=${verifiedUser.username || verifiedUser.id}, role=${verifiedUser.role})`
        });
      }

      const body = parsedBody || {};
      const targetId = String(body.id || body.targetUserId || req.query?.id || '').trim();
      const targetUsername = String(body.username || '').trim().toLowerCase().replace(/^@+/, '');
      const targetEmail = String(body.email || '').trim().toLowerCase();

      if (!targetId && !targetUsername && !targetEmail) {
        return res.status(400).json({ error: 'ID, username ou email do usuário é obrigatório para atualização.' });
      }

      // Localiza registro existente em users e capri_users (resiliente a id, username ou acentuação)
      const [usersMatchRs, capriMatchRs] = await Promise.all([
        client.execute({
          sql: `
            SELECT * FROM users
            WHERE (? != '' AND id = ?)
               OR (? != '' AND LOWER(REPLACE(TRIM(username), '@', '')) = ?)
               OR (? != '' AND LOWER(TRIM(email)) = ?)
            LIMIT 1
          `,
          args: [targetId, targetId, targetUsername, targetUsername, targetEmail, targetEmail]
        }).catch(() => ({ rows: [] as any[] })),
        client.execute({
          sql: `
            SELECT * FROM capri_users
            WHERE (? != '' AND id = ?)
               OR (? != '' AND LOWER(REPLACE(TRIM(username), '@', '')) = ?)
               OR (? != '' AND LOWER(TRIM(email)) = ?)
            LIMIT 1
          `,
          args: [targetId, targetId, targetUsername, targetUsername, targetEmail, targetEmail]
        }).catch(() => ({ rows: [] as any[] }))
      ]);

      let existingUserRow: any = usersMatchRs.rows?.[0] || null;
      let existingCapriRow: any = capriMatchRs.rows?.[0] || null;

      if (!existingUserRow && targetUsername) {
        const allU = await client.execute({ sql: `SELECT * FROM users`, args: [] });
        const normTarget = normalizeAuthText(targetUsername);
        existingUserRow = (allU.rows || []).find(
          (r: any) => normalizeAuthText(r.username).replace(/^@+/, '') === normTarget
        ) || null;
      }
      if (!existingCapriRow && targetUsername) {
        const allC = await client.execute({ sql: `SELECT * FROM capri_users`, args: [] });
        const normTarget = normalizeAuthText(targetUsername);
        existingCapriRow = (allC.rows || []).find(
          (r: any) => normalizeAuthText(r.username).replace(/^@+/, '') === normTarget
        ) || null;
      }

      if (!existingUserRow && !existingCapriRow) {
        return res.status(404).json({
          error: `Usuário não encontrado no Turso (id=${targetId || '-'}, username=${targetUsername || '-'}).`
        });
      }

      const baseRow = existingUserRow || existingCapriRow;
      const resolvedUserId = String(existingUserRow?.id || existingCapriRow?.id || targetId);
      const resolvedCapriId = String(existingCapriRow?.id || existingUserRow?.id || targetId);
      const resolvedUsername = String(
        existingUserRow?.username || existingCapriRow?.username || targetUsername || resolvedUserId
      ).trim().toLowerCase().replace(/^@+/, '');

      const existingRaw = parseJsonSafe<Record<string, any>>(
        existingCapriRow?.raw_data ?? existingUserRow?.raw_data,
        {}
      );
      const isTargetMasterAccount =
        resolvedUserId === 'master_developments_admin' ||
        resolvedUsername === 'developments' ||
        String(existingCapriRow?.email || existingUserRow?.email || '').trim().toLowerCase() === 'developments@capricorniocoffees.com.br' ||
        Boolean(existingRaw.isMaster);

      if (isTargetMasterAccount && !verifiedUser.isMaster) {
        return res.status(403).json({
          error: 'Acesso negado (403): Apenas a conta Master pode alterar configurações da conta Master.'
        });
      }

      const nowIso = new Date().toISOString();

      const nextActive = isTargetMasterAccount
        ? 1
        : body.active !== undefined
        ? (body.active === false || body.active === 0 ? 0 : 1)
        : (body.status !== undefined
            ? (String(body.status).trim().toLowerCase() === 'inativo' ? 0 : 1)
            : (existingUserRow?.active === 0 || String(existingCapriRow?.status || '').toLowerCase() === 'inativo' ? 0 : 1));
      const nextStatus = nextActive === 1 ? 'Ativo' : 'Inativo';
      const nextRole = isTargetMasterAccount
        ? 'admin'
        : String(body.role ?? baseRow?.role ?? 'operador').trim() || 'operador';

      const requestedRoleNorm = normalizeAuthText(nextRole);
      const isPromotingToAdminRole = ['admin', 'adm', 'adm master', 'admin master', 'administrador', 'super_admin', 'superadmin', 'super admin', 'master'].includes(requestedRoleNorm);
      if (!verifiedUser.isAdmin && !verifiedUser.isMaster && (isPromotingToAdminRole || body.isMaster === true || body.isAdmin === true)) {
        return res.status(403).json({
          error: 'Acesso negado (403): Apenas administradores podem conceder perfil administrativo ou Master.'
        });
      }
      if (!verifiedUser.isMaster && body.isMaster === true && !isTargetMasterAccount) {
        return res.status(403).json({
          error: 'Acesso negado (403): Apenas a conta Master pode conceder privilégio Master.'
        });
      }
      const nextName = String(body.name ?? baseRow?.name ?? resolvedUsername).trim();
      const nextEmail = String(body.email ?? baseRow?.email ?? `${resolvedUsername}@caprinexus.local`).trim().toLowerCase();

      const nextPerms = body.permissions !== undefined
        ? body.permissions
        : parseJsonSafe<Record<string, string[]>>(
            existingCapriRow?.permissions ?? existingUserRow?.permissions_json ?? existingRaw.permissions,
            {}
          );
      const nextAllowed = Array.isArray(body.allowedModules)
        ? body.allowedModules
        : parseJsonSafe<string[]>(
            existingCapriRow?.allowed_modules ?? existingRaw.allowedModules,
            Object.keys(nextPerms || {})
          );
      const rawCapsInput =
        body.specialCapabilities ??
        body.approvals ??
        body.aprovacoes ??
        body.approvalModules;
      const nextCaps = Array.from(new Set(
        (Array.isArray(rawCapsInput)
          ? rawCapsInput
          : parseJsonSafe<string[]>(
              existingCapriRow?.special_capabilities ??
                existingCapriRow?.approvals ??
                existingUserRow?.special_capabilities ??
                existingUserRow?.approvals ??
                existingRaw.specialCapabilities ??
                existingRaw.approvals,
              []
            )
        )
          .map((c: any) => String(c || '').trim())
          .filter(Boolean)
      ));
      const nextRdv = body.rdvAccess && typeof body.rdvAccess === 'object'
        ? body.rdvAccess
        : parseJsonSafe<Record<string, boolean>>(
            existingCapriRow?.rdv_access ?? existingRaw.rdvAccess,
            {}
          );
      const nextIsMaster = resolvedUsername === 'developments'
        ? true
        : Boolean(body.isMaster === true && resolvedUsername !== 'wilianjcr');

      const mergedRaw: Record<string, any> = {
        ...existingRaw,
        id: resolvedUserId,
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
        approvals: nextCaps,
        rdvAccess: nextRdv,
        updatedAt: nowIso
      };
      delete mergedRaw.password;
      delete mergedRaw.senha;
      const rawJson = JSON.stringify(mergedRaw);

      let totalAffected = 0;

      if (existingUserRow) {
        const capsJson = JSON.stringify(nextCaps || []);
        const uRes = await client.execute({
          sql: `
            UPDATE users
            SET email = ?, name = ?, role = ?, active = ?, permissions_json = ?,
                special_capabilities = ?, approvals = ?, raw_data = ?, updated_at = ?
            WHERE id = ? OR LOWER(REPLACE(TRIM(username), '@', '')) = ?
          `,
          args: [
            nextEmail, nextName, nextRole, nextActive, JSON.stringify(nextPerms || {}),
            capsJson, capsJson, rawJson, nowIso,
            resolvedUserId, resolvedUsername
          ]
        });
        totalAffected += Number(uRes.rowsAffected || 0);
      }

      if (existingCapriRow) {
        const capsJson = JSON.stringify(nextCaps || []);
        const cRes = await client.execute({
          sql: `
            UPDATE capri_users
            SET email = ?, name = ?, display_name = ?, role = ?, status = ?,
                use_custom_permissions = 1, allowed_modules = ?, special_capabilities = ?, approvals = ?,
                permissions = ?, rdv_access = ?, raw_data = ?, updated_at = ?
            WHERE id = ? OR LOWER(REPLACE(TRIM(username), '@', '')) = ?
          `,
          args: [
            nextEmail, nextName, nextName, nextRole, nextStatus,
            JSON.stringify(nextAllowed || []), capsJson, capsJson,
            JSON.stringify(nextPerms || {}), JSON.stringify(nextRdv || {}), rawJson, nowIso,
            resolvedCapriId, resolvedUsername
          ]
        });
        totalAffected += Number(cRes.rowsAffected || 0);
      }

      if (totalAffected === 0) {
        return res.status(404).json({
          error: 'Nenhuma linha foi alterada no banco Turso ao atualizar o usuário.'
        });
      }

      // Read-After-Write direto do Turso
      const [freshUserRs, freshCapriRs] = await Promise.all([
        client.execute({ sql: `SELECT * FROM users WHERE id = ? LIMIT 1`, args: [resolvedUserId] }).catch(() => ({ rows: [] as any[] })),
        client.execute({ sql: `SELECT * FROM capri_users WHERE id = ? LIMIT 1`, args: [resolvedCapriId] }).catch(() => ({ rows: [] as any[] }))
      ]);
      const freshCombined = {
        ...(freshUserRs.rows?.[0] || {}),
        ...(freshCapriRs.rows?.[0] || {})
      };

      return res.status(200).json({
        success: true,
        rowsAffected: totalAffected,
        user: sanitizeUserRow(freshCombined)
      });
    }

    return res.status(405).json({ error: 'Método não permitido. Use GET, PUT, PATCH ou POST.' });
  } catch (error: any) {
    return res.status(500).json({ error: error?.message || 'Erro ao processar usuários no Turso.' });
  }
}
