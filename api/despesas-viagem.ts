// api/despesas-viagem.ts
// Vercel Serverless Function — Backend Oficial do Módulo Despesas de Viagem (#/despesas-viagem) com Turso libSQL

import {
  authenticateAndLoadUser,
  getSharedTursoClient,
  parseRequestJsonBody
} from './_lib/authMiddleware.js';

export const config = {
  maxDuration: 20
};

const FINANCIAL_RESTRICTED_STATUSES = new Set([
  'Aprovado',
  'Aprovado pelo gestor',
  'Rejeitado',
  'Reprovado',
  'Reembolsado',
  'Finalizado',
  'Pago',
  'Devolvido para correção',
  'Devolvido para Correção',
  'Devolvido para Ajuste',
  'Glosado',
  'Auditado'
]);

const FINANCIAL_AUDIT_ACTIONS = new Set([
  'approve',
  'reject',
  'glosa',
  'pay',
  'audit',
  'conferir',
  'devolver',
  'reembolsar',
  'finalizar'
]);

function normalizeText(val: unknown): string {
  return String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function canPerformFinancialConference(user: any): boolean {
  if (!user) return false;
  if (user.isAdmin || user.isMaster) return true;
  const role = normalizeText(user.role);
  if (['admin', 'administrador', 'adm', 'control', 'controladoria', 'financeiro'].includes(role)) {
    return true;
  }
  if (user.rdvAccess?.financeiro === true) return true;
  const perms = user.permissions?.despesas_viagem;
  if (Array.isArray(perms) && (perms.includes('approve') || perms.includes('validate'))) {
    return true;
  }
  const caps = Array.isArray(user.specialCapabilities) ? user.specialCapabilities : [];
  if (caps.includes('despesas_aprovar') || caps.includes('rdv_validar_pagamento') || caps.includes('despesas_viagem_conferencia')) {
    return true;
  }
  const allowedMods = Array.isArray(user.allowedModules) ? user.allowedModules : [];
  if (allowedMods.includes('despesas_aprovar') || allowedMods.includes('conferencia_despesas')) {
    return true;
  }
  return false;
}

function canAccessDespesasViagem(user: any): boolean {
  if (!user) return false;
  if (canPerformFinancialConference(user)) return true;
  if (user.rdvAccess?.viajante === true) return true;
  const perms = user.permissions?.despesas_viagem;
  if (Array.isArray(perms) && perms.length > 0) return true;
  const allowedMods = Array.isArray(user.allowedModules) ? user.allowedModules : [];
  if (allowedMods.includes('despesas_viagem') || allowedMods.includes('rdv')) return true;
  const caps = Array.isArray(user.specialCapabilities) ? user.specialCapabilities : [];
  if (caps.includes('despesas_viagem_viajante')) return true;
  return false;
}

function isOwnRecord(record: any, user: any): boolean {
  if (!record || !user) return false;
  const identifiers = new Set(
    [user.id, user.username, user.email, user.name]
      .map(normalizeText)
      .filter(Boolean)
  );
  const candidates = [
    record.usuarioId,
    record.usuario_id,
    record.userId,
    record.createdByUserId,
    record.criadoPorUsuarioId,
    record.collaboratorUsername,
    record.collaborator_username,
    record.employeeEmail,
    record.employee_email,
    record.employeeName,
    record.createdBy
  ]
    .map(normalizeText)
    .filter(Boolean);

  if (candidates.some(c => identifiers.has(c))) return true;
  if (Array.isArray(record.participants)) {
    return record.participants.some((p: any) => {
      const pe = normalizeText(p?.email);
      const pn = normalizeText(p?.name);
      return (pe && identifiers.has(pe)) || (pn && identifiers.has(pn));
    });
  }
  return false;
}

function hasFinancialAuditMutation(payload: any, action?: string): boolean {
  if (action && FINANCIAL_AUDIT_ACTIONS.has(normalizeText(action))) return true;
  if (!payload || typeof payload !== 'object') return false;
  if (payload.status && FINANCIAL_RESTRICTED_STATUSES.has(String(payload.status))) return true;
  if (payload.verificationStatus && String(payload.verificationStatus) !== 'Pendente') return true;
  if (
    payload.approvedBy !== undefined ||
    payload.rejectedBy !== undefined ||
    payload.paidAt !== undefined ||
    payload.reimbursedAt !== undefined ||
    payload.financeiroConferencia !== undefined ||
    payload.financeAudit !== undefined ||
    payload.glosaValue !== undefined
  ) {
    return true;
  }
  return false;
}

let schemaReadyPromise: Promise<void> | null = null;

async function ensureDespesasViagemSchema(client: any): Promise<void> {
  if (schemaReadyPromise) return schemaReadyPromise;
  schemaReadyPromise = (async () => {
    const ddl = [
      `CREATE TABLE IF NOT EXISTS despesas_viagem_relatorios (
        id TEXT PRIMARY KEY,
        code TEXT,
        usuario_id TEXT,
        collaborator_username TEXT,
        employee_email TEXT,
        status TEXT,
        data_inicio TEXT,
        created_at TEXT,
        updated_at TEXT,
        raw_data TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS despesas_viagem_itens (
        id TEXT PRIMARY KEY,
        relatorio_id TEXT NOT NULL,
        tipo TEXT DEFAULT 'expense',
        usuario_id TEXT,
        status TEXT,
        data_despesa TEXT,
        created_at TEXT,
        updated_at TEXT,
        raw_data TEXT NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_dv_relatorios_usuario ON despesas_viagem_relatorios (usuario_id, collaborator_username)`,
      `CREATE INDEX IF NOT EXISTS idx_dv_relatorios_status ON despesas_viagem_relatorios (status)`,
      `CREATE INDEX IF NOT EXISTS idx_dv_relatorios_data ON despesas_viagem_relatorios (data_inicio, created_at)`,
      `CREATE INDEX IF NOT EXISTS idx_dv_itens_relatorio ON despesas_viagem_itens (relatorio_id)`,
      `CREATE INDEX IF NOT EXISTS idx_dv_itens_tipo ON despesas_viagem_itens (tipo)`
    ];
    for (const sql of ddl) {
      await client.execute({ sql, args: [] });
    }
  })().catch(err => {
    schemaReadyPromise = null;
    throw err;
  });
  return schemaReadyPromise;
}

function parseRawRow(row: any): any {
  if (row?.raw_data) {
    try {
      const parsed = JSON.parse(String(row.raw_data));
      if (parsed && typeof parsed === 'object') {
        return {
          ...parsed,
          id: String(parsed.id || row.id || row.doc_id || '')
        };
      }
    } catch {
      // Fallback para colunas estruturadas
    }
  }
  return {
    ...row,
    id: String(row?.id || row?.doc_id || '')
  };
}

async function upsertRelatorio(client: any, relatorio: any, authedUser: any): Promise<void> {
  const nowIso = new Date().toISOString();
  const id = String(relatorio.id).trim();
  const usuarioId = String(relatorio.usuarioId || relatorio.userId || authedUser.id || '').trim();
  const collaboratorUsername = String(
    relatorio.collaboratorUsername || relatorio.employeeName || authedUser.username || ''
  ).trim();
  const employeeEmail = String(relatorio.employeeEmail || authedUser.email || '').trim().toLowerCase();
  const status = String(relatorio.status || 'Em preenchimento').trim();
  const dataInicio = String(relatorio.startDate || relatorio.dataInicio || nowIso.slice(0, 10)).slice(0, 10);
  const createdAt = String(relatorio.createdAt || nowIso);
  const updatedAt = String(relatorio.updatedAt || nowIso);

  const enriched = {
    ...relatorio,
    id,
    usuarioId: relatorio.usuarioId || usuarioId,
    collaboratorUsername: relatorio.collaboratorUsername || collaboratorUsername,
    createdAt,
    updatedAt
  };

  await client.execute({
    sql: `
      INSERT INTO despesas_viagem_relatorios (
        id, code, usuario_id, collaborator_username, employee_email, status, data_inicio, created_at, updated_at, raw_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        code = excluded.code,
        usuario_id = excluded.usuario_id,
        collaborator_username = excluded.collaborator_username,
        employee_email = excluded.employee_email,
        status = excluded.status,
        data_inicio = excluded.data_inicio,
        updated_at = excluded.updated_at,
        raw_data = excluded.raw_data
    `,
    args: [
      id,
      String(relatorio.code || id),
      usuarioId,
      collaboratorUsername,
      employeeEmail,
      status,
      dataInicio,
      createdAt,
      updatedAt,
      JSON.stringify(enriched)
    ]
  });
}

async function upsertItem(
  client: any,
  item: any,
  tipo: 'expense' | 'mileage',
  authedUser: any
): Promise<void> {
  const nowIso = new Date().toISOString();
  const id = String(item.id).trim();
  const relatorioId = String(item.rdvId || item.relatorioId || '').trim();
  const usuarioId = String(item.usuarioId || item.userId || authedUser.id || '').trim();
  const status = String(item.verificationStatus || item.status || 'Pendente').trim();
  const dataDespesa = String(item.date || item.dataDespesa || nowIso.slice(0, 10)).slice(0, 10);
  const createdAt = String(item.createdAt || nowIso);
  const updatedAt = String(item.updatedAt || nowIso);

  const enriched = {
    ...item,
    id,
    rdvId: relatorioId || item.rdvId,
    createdAt,
    updatedAt
  };

  await client.execute({
    sql: `
      INSERT INTO despesas_viagem_itens (
        id, relatorio_id, tipo, usuario_id, status, data_despesa, created_at, updated_at, raw_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        relatorio_id = excluded.relatorio_id,
        tipo = excluded.tipo,
        usuario_id = excluded.usuario_id,
        status = excluded.status,
        data_despesa = excluded.data_despesa,
        updated_at = excluded.updated_at,
        raw_data = excluded.raw_data
    `,
    args: [
      id,
      relatorioId,
      tipo,
      usuarioId,
      status,
      dataDespesa,
      createdAt,
      updatedAt,
      JSON.stringify(enriched)
    ]
  });
}

export default async function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,POST,PUT,DELETE');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version, Authorization, X-Capri-User'
  );

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const client = getSharedTursoClient();
  if (!client) {
    return res.status(500).json({ error: 'Configuração do banco de dados Turso ausente ou inválida.' });
  }

  try {
    let parsedBody: Record<string, any> = {};
    if (req.method === 'POST' || req.method === 'PUT' || req.method === 'DELETE') {
      const bodyResult = parseRequestJsonBody(req.body);
      if (!bodyResult.ok) {
        return res.status(400).json({ error: bodyResult.error });
      }
      parsedBody = bodyResult.data;
    }

    const authedUser = await authenticateAndLoadUser(req, client, parsedBody);
    if (!authedUser) {
      return res.status(401).json({ error: 'Sessão não autenticada ou usuário inativo. Faça login novamente.' });
    }

    if (!canAccessDespesasViagem(authedUser)) {
      return res.status(403).json({
        error: 'Acesso negado (403): Usuário sem permissão para o módulo Despesas de Viagem.'
      });
    }

    await ensureDespesasViagemSchema(client);
    const isFinance = canPerformFinancialConference(authedUser);

    // 1. GET — Listagem de relatórios e itens (com fallback compatível de capri_collection_docs)
    if (req.method === 'GET') {
      const filterId = String(req.query?.id || '').trim();
      const filterStatus = String(req.query?.status || '').trim();
      const startDate = String(req.query?.startDate || '').trim();
      const endDate = String(req.query?.endDate || '').trim();

      const [relRs, itemRs, legacyRdvsRs, legacyExpRs, legacyMilRs] = await Promise.all([
        client.execute({ sql: 'SELECT * FROM despesas_viagem_relatorios ORDER BY created_at DESC', args: [] }),
        client.execute({ sql: 'SELECT * FROM despesas_viagem_itens ORDER BY created_at DESC', args: [] }),
        client.execute({
          sql: `SELECT doc_id, raw_data FROM capri_collection_docs WHERE collection_name = 'despesas_viagem_rdvs'`,
          args: []
        }).catch(() => ({ rows: [] })),
        client.execute({
          sql: `SELECT doc_id, raw_data FROM capri_collection_docs WHERE collection_name = 'despesas_viagem_expenses'`,
          args: []
        }).catch(() => ({ rows: [] })),
        client.execute({
          sql: `SELECT doc_id, raw_data FROM capri_collection_docs WHERE collection_name = 'despesas_viagem_mileage'`,
          args: []
        }).catch(() => ({ rows: [] }))
      ]);

      const rdvMap = new Map<string, any>();
      for (const row of legacyRdvsRs.rows || []) {
        const parsed = parseRawRow(row);
        if (parsed.id) rdvMap.set(parsed.id, parsed);
      }
      for (const row of relRs.rows || []) {
        const parsed = parseRawRow(row);
        if (parsed.id) rdvMap.set(parsed.id, parsed);
      }

      const expMap = new Map<string, any>();
      const milMap = new Map<string, any>();

      for (const row of legacyExpRs.rows || []) {
        const parsed = parseRawRow(row);
        if (parsed.id) expMap.set(parsed.id, parsed);
      }
      for (const row of legacyMilRs.rows || []) {
        const parsed = parseRawRow(row);
        if (parsed.id) milMap.set(parsed.id, parsed);
      }
      for (const row of itemRs.rows || []) {
        const parsed = parseRawRow(row);
        if (!parsed.id) continue;
        if (String(row.tipo || 'expense') === 'mileage') {
          milMap.set(parsed.id, parsed);
        } else {
          expMap.set(parsed.id, parsed);
        }
      }

      let rdvs = Array.from(rdvMap.values());
      if (!isFinance) {
        rdvs = rdvs.filter(r => isOwnRecord(r, authedUser));
      }
      if (filterId) {
        rdvs = rdvs.filter(r => r.id === filterId);
      }
      if (filterStatus) {
        rdvs = rdvs.filter(r => normalizeText(r.status) === normalizeText(filterStatus));
      }
      if (startDate) {
        rdvs = rdvs.filter(r => String(r.startDate || r.dataInicio || r.createdAt || '').slice(0, 10) >= startDate);
      }
      if (endDate) {
        rdvs = rdvs.filter(r => String(r.startDate || r.dataInicio || r.createdAt || '').slice(0, 10) <= endDate);
      }

      const allowedRdvIds = new Set(rdvs.map(r => r.id));
      const expenses = Array.from(expMap.values()).filter(
        e => isFinance || !e.rdvId || allowedRdvIds.has(e.rdvId) || isOwnRecord(e, authedUser)
      );
      const mileage = Array.from(milMap.values()).filter(
        m => isFinance || !m.rdvId || allowedRdvIds.has(m.rdvId) || isOwnRecord(m, authedUser)
      );

      const relatorios = rdvs.map(r => ({
        ...r,
        itens: expenses.filter(e => e.rdvId === r.id),
        quilometragem: mileage.filter(m => m.rdvId === r.id)
      }));

      return res.status(200).json({
        success: true,
        relatorios,
        rdvs,
        expenses,
        mileage
      });
    }

    // 2. POST — Criar ou sincronizar (upsert idempotente) relatório(s) / item(ns)
    if (req.method === 'POST') {
      const action = String(parsedBody.action || '').trim();
      const rdvsBatch = Array.isArray(parsedBody.rdvs || parsedBody.relatorios)
        ? parsedBody.rdvs || parsedBody.relatorios
        : parsedBody.relatorio || parsedBody.rdv
        ? [parsedBody.relatorio || parsedBody.rdv]
        : [];
      const expensesBatch = Array.isArray(parsedBody.expenses)
        ? parsedBody.expenses
        : parsedBody.expense
        ? [parsedBody.expense]
        : [];
      const mileageBatch = Array.isArray(parsedBody.mileage)
        ? parsedBody.mileage
        : parsedBody.mileageRecord
        ? [parsedBody.mileageRecord]
        : [];

      const touchesFinancialAudit =
        hasFinancialAuditMutation(parsedBody, action) ||
        rdvsBatch.some((r: any) => hasFinancialAuditMutation(r, action)) ||
        expensesBatch.some((e: any) => hasFinancialAuditMutation(e, action));

      if (touchesFinancialAudit && !isFinance) {
        return res.status(403).json({
          error: 'Acesso negado (403): Apenas Conferência Financeira ou Administrador pode aprovar, reprovar, glosar ou pagar despesas de viagem.'
        });
      }

      for (const rdv of rdvsBatch) {
        if (!rdv || !rdv.id) continue;
        await upsertRelatorio(client, rdv, authedUser);
        if (Array.isArray(rdv.itens)) {
          for (const item of rdv.itens) {
            if (item && item.id) {
              await upsertItem(client, { ...item, rdvId: item.rdvId || rdv.id }, 'expense', authedUser);
            }
          }
        }
      }

      for (const exp of expensesBatch) {
        if (exp && exp.id) {
          await upsertItem(client, exp, 'expense', authedUser);
        }
      }

      for (const mil of mileageBatch) {
        if (mil && mil.id) {
          await upsertItem(client, mil, 'mileage', authedUser);
        }
      }

      return res.status(200).json({
        success: true,
        savedRdvs: rdvsBatch.length,
        savedExpenses: expensesBatch.length,
        savedMileage: mileageBatch.length
      });
    }

    // 3. PUT — Atualizar relatório, itens, justificativas ou conferência financeira
    if (req.method === 'PUT') {
      const action = String(parsedBody.action || '').trim();
      const targetRelatorio = parsedBody.relatorio || parsedBody.rdv;
      const targetExpense = parsedBody.expense;
      const targetMileage = parsedBody.mileageRecord || parsedBody.mileage;

      const touchesFinancialAudit =
        hasFinancialAuditMutation(parsedBody, action) ||
        hasFinancialAuditMutation(targetRelatorio, action) ||
        hasFinancialAuditMutation(targetExpense, action);

      if (touchesFinancialAudit && !isFinance) {
        return res.status(403).json({
          error: 'Acesso negado (403): Apenas Conferência Financeira ou Administrador pode executar ações de conferência financeira.'
        });
      }

      if (targetRelatorio && targetRelatorio.id) {
        if (!isFinance && !isOwnRecord(targetRelatorio, authedUser)) {
          return res.status(403).json({
            error: 'Acesso negado (403): Você só pode atualizar seus próprios relatórios de viagem.'
          });
        }
        await upsertRelatorio(client, targetRelatorio, authedUser);
        if (Array.isArray(targetRelatorio.itens)) {
          for (const item of targetRelatorio.itens) {
            if (item && item.id) {
              await upsertItem(client, { ...item, rdvId: item.rdvId || targetRelatorio.id }, 'expense', authedUser);
            }
          }
        }
      }

      if (targetExpense && targetExpense.id) {
        await upsertItem(client, targetExpense, 'expense', authedUser);
      }

      if (targetMileage && !Array.isArray(targetMileage) && targetMileage.id) {
        await upsertItem(client, targetMileage, 'mileage', authedUser);
      }

      return res.status(200).json({ success: true });
    }

    // 4. DELETE — Remover relatório (e itens) ou item específico
    if (req.method === 'DELETE') {
      const targetId = String(req.query?.id || parsedBody.id || '').trim();
      const targetType = String(req.query?.type || parsedBody.type || 'relatorio').trim().toLowerCase();

      if (!targetId) {
        return res.status(400).json({ error: 'ID obrigatório para exclusão.' });
      }

      if (targetType === 'expense' || targetType === 'mileage' || targetType === 'item') {
        const existingItemRs = await client.execute({
          sql: 'SELECT * FROM despesas_viagem_itens WHERE id = ? LIMIT 1',
          args: [targetId]
        });
        const existingItem = existingItemRs.rows?.[0] ? parseRawRow(existingItemRs.rows[0]) : null;
        if (existingItem && !isFinance && !isOwnRecord(existingItem, authedUser)) {
          return res.status(403).json({ error: 'Acesso negado (403): Sem permissão para excluir este lançamento.' });
        }
        await client.execute({ sql: 'DELETE FROM despesas_viagem_itens WHERE id = ?', args: [targetId] });
        await client.execute({
          sql: `DELETE FROM capri_collection_docs WHERE collection_name IN ('despesas_viagem_expenses', 'despesas_viagem_mileage') AND doc_id = ?`,
          args: [targetId]
        }).catch(() => {});
        return res.status(200).json({ success: true, deletedId: targetId });
      }

      const existingRs = await client.execute({
        sql: 'SELECT * FROM despesas_viagem_relatorios WHERE id = ? LIMIT 1',
        args: [targetId]
      });
      const existing = existingRs.rows?.[0] ? parseRawRow(existingRs.rows[0]) : null;

      if (existing && !isFinance) {
        if (!isOwnRecord(existing, authedUser)) {
          return res.status(403).json({
            error: 'Acesso negado (403): Você só pode excluir seus próprios relatórios de viagem.'
          });
        }
        if (FINANCIAL_RESTRICTED_STATUSES.has(String(existing.status || ''))) {
          return res.status(403).json({
            error: 'Acesso negado (403): Relatórios já aprovados, auditados ou pagos não podem ser excluídos pelo viajante.'
          });
        }
      }

      await client.execute({ sql: 'DELETE FROM despesas_viagem_itens WHERE relatorio_id = ?', args: [targetId] });
      await client.execute({ sql: 'DELETE FROM despesas_viagem_relatorios WHERE id = ?', args: [targetId] });
      await client.execute({
        sql: `DELETE FROM capri_collection_docs WHERE collection_name = 'despesas_viagem_rdvs' AND doc_id = ?`,
        args: [targetId]
      }).catch(() => {});

      return res.status(200).json({ success: true, deletedId: targetId });
    }

    return res.status(405).json({ error: 'Método HTTP não suportado.' });
  } catch (err: any) {
    console.error('[API /api/despesas-viagem] Erro:', err);
    return res.status(500).json({ error: err?.message || 'Erro interno no endpoint Despesas de Viagem.' });
  }
}
