// api/turso.ts
// Vercel Serverless Function — Backend Seguro Oficial de Conexão com Turso libSQL
// Protege credenciais e isola operações SQL no ambiente do servidor.

import {
  applyCorsHeaders,
  authenticateAndLoadUser,
  getSharedTursoClient,
  parseRequestJsonBody
} from './_lib/authMiddleware.js';

export const config = {
  maxDuration: 20
};

const ALL_CHECKLIST_ACESSOS = ['portaria', 'balanca', 'armazem', 'qualidade', 'logistica'] as const;
let userPrefsAvatarColumnEnsured = false;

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
      } catch (_) {}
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
      } catch (_) {}
    }
    return Boolean(acesso && allowedAcessos.includes(acesso));
  });
}

function sanitizeSensitiveUserRow(row: any): any {
  if (!row || typeof row !== 'object') return row;
  const copy: Record<string, any> = { ...row };
  delete copy.password_plain;
  delete copy.password_hash;
  delete copy.passwordHash;
  delete copy.password;
  delete copy.senha;
  if (typeof copy.raw_data === 'string' && copy.raw_data.trim()) {
    try {
      const parsed = JSON.parse(copy.raw_data);
      if (parsed && typeof parsed === 'object') {
        delete parsed.password_plain;
        delete parsed.password_hash;
        delete parsed.passwordHash;
        delete parsed.password;
        delete parsed.senha;
        copy.raw_data = JSON.stringify(parsed);
      }
    } catch (_) {}
  }
  return copy;
}

const RESTRICTED_FINANCE_TABLES = [
  'rdv_records',
  'rdv_logs',
  'rdv_colaboradores_pix',
  'despesas_viagem_relatorios',
  'despesas_viagem_itens'
] as const;

const RESTRICTED_AUDIT_TABLES = [
  'system_audit_logs',
  'audit_logs'
] as const;

function validateSqlSafety(sql: string, verifiedUser: any): string | null {
  if (/(?:^\s*|;\s*)(drop|truncate|alter)\b/i.test(sql)) {
    return 'Operação DDL destrutiva não permitida via API.';
  }
  const isDdl = /^\s*create\s+(table|index)\s+if\s+not\s+exists/i.test(sql);
  if (isDdl) return null;

  if (/^\s*(delete|update)\b/i.test(sql) && !/\bwhere\b/i.test(sql)) {
    return 'Operação bloqueada (403): DELETE ou UPDATE sem cláusula WHERE não é permitido via API.';
  }

  const lower = sql.toLowerCase();
  const isWrite = /^\s*(insert|replace|update|delete)\b/i.test(sql);
  const touchesUserTable = /\b(capri_users|users)\b/.test(lower);
  if (touchesUserTable) {
    if (!verifiedUser?.isAdmin) {
      return 'Acesso negado (403): Apenas administradores podem consultar ou alterar tabelas de usuários.';
    }
    if (isWrite && !verifiedUser?.verifiedByToken) {
      return 'Sessão sem token assinado válido (401): Faça login novamente para alterar usuários.';
    }
  }

  const touchesAuditTable = RESTRICTED_AUDIT_TABLES.some(tbl => new RegExp(`\\b${tbl}\\b`, 'i').test(lower));
  if (touchesAuditTable) {
    if (/^\s*(update|delete)\b/i.test(sql) && !(verifiedUser?.isAdmin && verifiedUser?.verifiedByToken)) {
      return 'Acesso negado (403): Logs de auditoria não podem ser alterados ou excluídos por este perfil.';
    }
    if (/^\s*select\b/i.test(sql) && !verifiedUser?.isAdmin) {
      return 'Acesso negado (403): Apenas administradores podem consultar logs globais via SQL.';
    }
  }

  const touchesFinanceTable = RESTRICTED_FINANCE_TABLES.some(tbl => new RegExp(`\\b${tbl}\\b`, 'i').test(lower));
  if (touchesFinanceTable && isWrite) {
    const allowedFinance = verifiedUser?.isAdmin || canPerformFinanceRdvAction(verifiedUser);
    if (!allowedFinance) {
      return 'Acesso negado (403): Utilize os endpoints oficiais de RDV/Despesas de Viagem para alterar registros financeiros.';
    }
    if (!verifiedUser?.verifiedByToken) {
      return 'Sessão sem token assinado válido: Faça login novamente para alterações financeiras.';
    }
  }

  return null;
}

const FINANCIAL_RDV_STATUSES = new Set([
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

function canPerformFinanceRdvAction(user: any): boolean {
  if (!user) return false;
  if (user.isAdmin || user.isMaster) return true;
  const roleNorm = String(user.role || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  if (['admin', 'administrador', 'adm', 'control', 'controladoria', 'financeiro'].includes(roleNorm)) {
    return true;
  }
  if (user.rdvAccess?.financeiro === true) return true;
  const despesasPerms = Array.isArray(user.permissions?.despesas_viagem) ? user.permissions.despesas_viagem : [];
  if (despesasPerms.includes('approve') || despesasPerms.includes('validate')) return true;
  const caps = Array.isArray(user.specialCapabilities) ? user.specialCapabilities : [];
  if (caps.includes('despesas_aprovar')) return true;
  return false;
}

function hasFinancialAuditPayload(targetCollection: string, payload: any): boolean {
  if (!payload || typeof payload !== 'object') return false;
  if (targetCollection === 'despesas_viagem_rdvs') {
    const status = String(payload.status || '').trim();
    if (FINANCIAL_RDV_STATUSES.has(status)) return true;
    if (payload.reimbursementStatus === 'Pago' || payload.isReconciled === true) return true;
  }
  if (targetCollection === 'despesas_viagem_expenses') {
    if (payload.auditStatus && ['Aprovado', 'Glosado', 'Reprovado'].includes(String(payload.auditStatus))) {
      return true;
    }
    if (typeof payload.glosaAmount === 'number' && payload.glosaAmount > 0) return true;
    if (payload.isGlosada === true) return true;
  }
  return false;
}

export default async function handler(req: any, res: any) {
  applyCorsHeaders(req, res, 'GET,OPTIONS,POST');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const client = getSharedTursoClient();
  if (!client) {
    return res.status(500).json({ error: 'Configuração do banco Turso indisponível no servidor.' });
  }

  try {
    const bodyResult = parseRequestJsonBody(req.body);
    if (!bodyResult.ok) {
      return res.status(400).json({ error: bodyResult.error });
    }
    const body = bodyResult.data;
    const verifiedUser = await authenticateAndLoadUser(req, client, body);
    if (!verifiedUser) {
      return res.status(401).json({ error: 'Sessão não autenticada ou usuário inativo. Faça login novamente.' });
    }

    const queryCollection = typeof req.query?.collection === 'string' ? req.query.collection : '';
    const action = req.method === 'GET' && queryCollection ? 'fetch_collection' : body.action;
    const { sql, args = [], statements = [], table, id } = body;

    // 0. Leitura direta da tabela unificada capri_collection_docs (com parse de raw_data)
    if (action === 'fetch_collection') {
      const targetCollection = String(body.collection || queryCollection || '').replace(/[^a-zA-Z0-9_]/g, '');
      if (!targetCollection) {
        return res.status(400).json({ error: 'Nome da coleção obrigatório.' });
      }

      if (targetCollection === 'patio_checklists' && !verifiedUser.isAdmin && verifiedUser.allowedChecklists.length === 0) {
        return res.status(403).json({ error: 'Acesso negado (403): Sem permissão para visualizar checklists.' });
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

        if (targetCollection === 'nc_ac2_records') {
          try {
            const tblRs = await client.execute({
              sql: `SELECT id, num_registro, tipo, departamento, workflow_stage, status, data_abertura, updated_at, raw_data FROM nc_ac2_records`,
              args: []
            });
            const byId = new Map<string, any>();
            for (const item of parsedRows) {
              if (item?.id) byId.set(String(item.id), item);
            }
            const isClosed = (rec: any) =>
              String(rec?.status || '').toUpperCase() === 'ENCERRADA' ||
              String(rec?.workflowStage || rec?.workflow_stage || '').toLowerCase() === 'encerrada';

            for (const tr of tblRs.rows || []) {
              let tParsed: Record<string, any> = {};
              if ((tr as any).raw_data) {
                try {
                  tParsed = JSON.parse(String((tr as any).raw_data));
                } catch (_) {}
              }
              const tid = String(tParsed.id || (tr as any).id || '');
              if (!tid) continue;
              const normalizedTbl = {
                ...tParsed,
                id: tid,
                numRegistro: tParsed.numRegistro || String((tr as any).num_registro || tid),
                status: (tr as any).status ? String((tr as any).status) : tParsed.status,
                workflowStage: (tr as any).workflow_stage ? String((tr as any).workflow_stage) : tParsed.workflowStage,
                updatedAt: String((tr as any).updated_at || tParsed.updatedAt || '')
              };
              const existing = byId.get(tid);
              if (!existing) {
                byId.set(tid, normalizedTbl);
              } else if (isClosed(normalizedTbl) && !isClosed(existing)) {
                byId.set(tid, normalizedTbl);
              } else if (isClosed(existing) && !isClosed(normalizedTbl)) {
                // Mantém ENCERRADA de capri_collection_docs
              } else if (String(normalizedTbl.updatedAt || '') > String(existing.updatedAt || '')) {
                byId.set(tid, normalizedTbl);
              }
            }
            parsedRows = Array.from(byId.values());
          } catch (_) {
            // Se a tabela dedicada ainda não existir, mantém parsedRows de capri_collection_docs
          }
        }

        if (targetCollection === 'ordens_servico') {
          const byId = new Map<string, any>();
          for (const item of parsedRows) {
            if (item?.id) byId.set(String(item.id), item);
          }
          for (const tblName of ['ordens_servico', 'tickets']) {
            try {
              const tblRs = await client.execute({ sql: `SELECT * FROM ${tblName}`, args: [] });
              for (const tr of tblRs.rows || []) {
                let tParsed: Record<string, any> = {};
                if ((tr as any).raw_data) {
                  try {
                    tParsed = JSON.parse(String((tr as any).raw_data));
                  } catch (_) {}
                }
                const tid = String(tParsed.id || (tr as any).id || '');
                if (!tid || byId.has(tid)) continue;
                byId.set(tid, { ...(tr as any), ...tParsed, id: tid });
              }
            } catch (_) {}
          }
          parsedRows = Array.from(byId.values());
        }

        if (targetCollection === 'manutencao_preventivas' || targetCollection === 'maintenance_plans') {
          const byId = new Map<string, any>();
          for (const item of parsedRows) {
            if (item?.id) byId.set(String(item.id), item);
          }
          const altColl = targetCollection === 'manutencao_preventivas' ? 'maintenance_plans' : 'manutencao_preventivas';
          try {
            const altRs = await client.execute({
              sql: `
                SELECT doc_id, area, status, created_at, updated_at, raw_data
                FROM capri_collection_docs
                WHERE collection_name = ?
                ORDER BY updated_at DESC, doc_id ASC
                LIMIT ?
              `,
              args: [altColl, limit]
            });
            for (const row of altRs.rows || []) {
              let parsed: Record<string, any> = {};
              if ((row as any).raw_data) {
                try {
                  parsed = JSON.parse(String((row as any).raw_data));
                } catch (_) {}
              }
              const tid = String(parsed.id ?? (row as any).doc_id ?? '');
              if (!tid || byId.has(tid)) continue;
              byId.set(tid, { ...parsed, id: tid });
            }
          } catch (_) {}
          for (const tblName of ['manutencao_preventivas', 'maintenance_plans']) {
            try {
              const tblRs = await client.execute({ sql: `SELECT * FROM ${tblName}`, args: [] });
              for (const tr of tblRs.rows || []) {
                let tParsed: Record<string, any> = {};
                if ((tr as any).raw_data) {
                  try {
                    tParsed = JSON.parse(String((tr as any).raw_data));
                  } catch (_) {}
                }
                const tid = String(tParsed.id || (tr as any).id || '');
                if (!tid || byId.has(tid)) continue;
                byId.set(tid, { ...(tr as any), ...tParsed, id: tid });
              }
            } catch (_) {}
          }
          parsedRows = Array.from(byId.values());
        }

        if (targetCollection === 'boletim_producao') {
          const byId = new Map<string, any>();
          for (const item of parsedRows) {
            if (item?.id) byId.set(String(item.id), item);
          }
          try {
            const tblRs = await client.execute({
              sql: 'SELECT * FROM boletim_producao ORDER BY data DESC, id ASC',
              args: []
            });
            for (const tr of tblRs.rows || []) {
              let tParsed: Record<string, any> = {};
              if ((tr as any).raw_data) {
                try {
                  tParsed = JSON.parse(String((tr as any).raw_data));
                } catch (_) {}
              }
              const tid = String(tParsed.id || (tr as any).id || '');
              if (!tid || byId.has(tid)) continue;
              byId.set(tid, { ...tParsed, ...(tr as any), id: tid });
            }
          } catch (_) {}
          parsedRows = Array.from(byId.values());
        }

        if (targetCollection === 'rebeneficio_guias') {
          parsedRows.sort((a: any, b: any) => {
            const ordA = Number(a?.ordem ?? a?.posicao ?? Number.MAX_SAFE_INTEGER);
            const ordB = Number(b?.ordem ?? b?.posicao ?? Number.MAX_SAFE_INTEGER);
            if (ordA !== ordB) return ordA - ordB;
            return String(a?.id || '').localeCompare(String(b?.id || ''));
          });
        }

        if (targetCollection === 'patio_checklists' && !verifiedUser.isAdmin) {
          parsedRows = filterChecklistRowsForUser(parsedRows, verifiedUser.allowedChecklists);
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

    // 0.05 Leitura direta de um único documento em capri_collection_docs por docId
    if (action === 'fetch_collection_doc') {
      const targetCollection = String(body.collection || queryCollection || '').replace(/[^a-zA-Z0-9_]/g, '');
      const docId = String(body.docId || body.id || '').trim();
      if (!targetCollection || !docId) {
        return res.status(400).json({ error: 'collection e docId são obrigatórios.' });
      }
      try {
        const rs = await client.execute({
          sql: `
            SELECT doc_id, area, status, created_at, updated_at, raw_data
            FROM capri_collection_docs
            WHERE collection_name = ? AND doc_id = ?
            LIMIT 1
          `,
          args: [targetCollection, docId]
        });
        const row: any = rs.rows?.[0];
        if (!row) {
          return res.status(200).json({ success: true, doc: null });
        }
        let parsed: Record<string, any> = {};
        if (row.raw_data) {
          try {
            parsed = JSON.parse(String(row.raw_data));
          } catch (_) {}
        }
        return res.status(200).json({
          success: true,
          doc: {
            ...parsed,
            id: parsed.id ?? String(row.doc_id || '')
          }
        });
      } catch (errDoc: any) {
        const msg = String(errDoc?.message || '');
        if (msg.toLowerCase().includes('no such table')) {
          return res.status(200).json({ success: true, doc: null });
        }
        throw errDoc;
      }
    }

    // 0.1 Gravação direta idempotente na tabela unificada capri_collection_docs
    if (action === 'upsert_collection_doc') {
      const targetCollection = String(body.collection || '').replace(/[^a-zA-Z0-9_]/g, '');
      const docId = String(body.docId || body.id || body.payload?.id || '').trim();
      const payload = body.payload;
      if (!targetCollection || !docId || !payload || typeof payload !== 'object') {
        return res.status(400).json({ error: 'collection, docId e payload são obrigatórios.' });
      }
      if (hasFinancialAuditPayload(targetCollection, payload) && !canPerformFinanceRdvAction(verifiedUser)) {
        return res.status(403).json({
          error: 'Acesso negado: apenas Conferência Financeira ou Administrador pode aprovar, reprovar, glosar, devolver ou pagar despesas de viagem.'
        });
      }
      const nowIso = new Date().toISOString();
      const rawJson = JSON.stringify({ ...payload, id: docId, updatedAt: payload.updatedAt || nowIso });
      await client.execute({
        sql: `
          INSERT INTO capri_collection_docs (
            collection_name, doc_id, area, status, created_at, updated_at, raw_data
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(collection_name, doc_id) DO UPDATE SET
            area = excluded.area,
            status = excluded.status,
            updated_at = excluded.updated_at,
            raw_data = excluded.raw_data
        `,
        args: [
          targetCollection,
          docId,
          payload.area ? String(payload.area) : (payload.setor ? String(payload.setor) : null),
          payload.status ? String(payload.status) : null,
          payload.createdAt ? String(payload.createdAt) : nowIso,
          String(payload.updatedAt || nowIso),
          rawJson
        ]
      });
      if (targetCollection === 'nc_ac2_records') {
        await client.execute({
          sql: `
            INSERT INTO nc_ac2_records (
              id, num_registro, tipo, departamento, workflow_stage, status, data_abertura, updated_at, raw_data
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              num_registro = excluded.num_registro,
              tipo = excluded.tipo,
              departamento = excluded.departamento,
              workflow_stage = excluded.workflow_stage,
              status = excluded.status,
              data_abertura = excluded.data_abertura,
              updated_at = excluded.updated_at,
              raw_data = excluded.raw_data
          `,
          args: [
            docId,
            String(payload.numRegistro || docId),
            String(payload.tipo || 'NC'),
            String(payload.departamento || payload.setor || payload.area || ''),
            String(payload.workflowStage || payload.workflow_stage || 'aberto'),
            String(payload.status || 'ABERTA'),
            String(payload.dataAbertura || payload.data_abertura || payload.criadoEm || nowIso.slice(0, 10)),
            String(payload.atualizadoEm || payload.updatedAt || nowIso),
            rawJson
          ]
        });
      }
      return res.status(200).json({ success: true, docId });
    }

    // 0.15 Gravação em lote atômica na tabela unificada capri_collection_docs (ex: reordenação de fila)
    if (action === 'batch_upsert_collection_docs') {
      const targetCollection = String(body.collection || '').replace(/[^a-zA-Z0-9_]/g, '');
      const items = Array.isArray(body.items) ? body.items : [];
      if (!targetCollection || items.length === 0) {
        return res.status(400).json({ error: 'collection e items são obrigatórios.' });
      }
      if (
        (targetCollection === 'despesas_viagem_rdvs' || targetCollection === 'despesas_viagem_expenses') &&
        items.some((it: any) => hasFinancialAuditPayload(targetCollection, it?.payload ?? it)) &&
        !canPerformFinanceRdvAction(verifiedUser)
      ) {
        return res.status(403).json({
          error: 'Acesso negado: apenas Conferência Financeira ou Administrador pode aprovar, reprovar, glosar, devolver ou pagar despesas de viagem.'
        });
      }
      const nowIso = new Date().toISOString();
      const statements = items
        .filter((it: any) => it && (it.docId || it.id || it.payload?.id) && it.payload && typeof it.payload === 'object')
        .map((it: any) => {
          const docId = String(it.docId || it.id || it.payload.id).trim();
          const payload = it.payload;
          const rawJson = JSON.stringify({ ...payload, id: docId, updatedAt: payload.updatedAt || nowIso });
          return {
            sql: `
              INSERT INTO capri_collection_docs (
                collection_name, doc_id, area, status, created_at, updated_at, raw_data
              ) VALUES (?, ?, ?, ?, ?, ?, ?)
              ON CONFLICT(collection_name, doc_id) DO UPDATE SET
                area = excluded.area,
                status = excluded.status,
                updated_at = excluded.updated_at,
                raw_data = excluded.raw_data
            `,
            args: [
              targetCollection,
              docId,
              payload.area ? String(payload.area) : (payload.setor ? String(payload.setor) : null),
              payload.status ? String(payload.status) : null,
              payload.createdAt ? String(payload.createdAt) : nowIso,
              String(payload.updatedAt || nowIso),
              rawJson
            ]
          };
        });

      if (statements.length === 0) {
        return res.status(400).json({ error: 'Nenhum item válido para gravação em lote.' });
      }

      const chunkSize = 100;
      for (let i = 0; i < statements.length; i += chunkSize) {
        await client.batch(statements.slice(i, i + chunkSize));
      }

      return res.status(200).json({ success: true, updatedCount: statements.length });
    }

    // 0.2 Exclusão direta por docId na tabela unificada capri_collection_docs
    if (action === 'delete_collection_doc') {
      const targetCollection = String(body.collection || '').replace(/[^a-zA-Z0-9_]/g, '');
      const docId = String(body.docId || body.id || '').trim();
      if (!targetCollection || !docId) {
        return res.status(400).json({ error: 'collection e docId são obrigatórios.' });
      }
      if ((targetCollection === 'users' || targetCollection === 'capri_users') && !verifiedUser.isAdmin) {
        return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem excluir registros de usuários.' });
      }
      if (docId === 'master_developments_admin') {
        return res.status(403).json({ error: 'Operação negada (403): A conta Master não pode ser excluída.' });
      }
      await client.execute({
        sql: 'DELETE FROM capri_collection_docs WHERE collection_name = ? AND doc_id = ?',
        args: [targetCollection, docId]
      });
      if (targetCollection === 'nc_ac2_records') {
        await client.execute({
          sql: 'DELETE FROM nc_ac2_records WHERE id = ?',
          args: [docId]
        });
      }
      return res.status(200).json({ success: true, deletedId: docId });
    }

    // 1. Execução de instrução SQL parametrizada individual segura
    if (action === 'execute') {
      if (!sql || typeof sql !== 'string') {
        return res.status(400).json({ error: 'Instrução SQL obrigatória.' });
      }
      const sqlSafetyError = validateSqlSafety(sql, verifiedUser);
      if (sqlSafetyError) {
        return res.status(403).json({ error: sqlSafetyError });
      }

      const lowerSql = sql.toLowerCase();
      const touchesChecklists = lowerSql.includes('patio_checklists');
      const isDdl = /^\s*create\s+(table|index)\s+if\s+not\s+exists/i.test(sql);

      if (touchesChecklists && !isDdl) {
        if (/^\s*delete\s+/i.test(sql) && !verifiedUser.isAdmin) {
          return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem excluir checklists.' });
        }
        if (/^\s*(insert|replace|update)\s+/i.test(sql) && !verifiedUser.isAdmin) {
          const targetAcesso = extractChecklistAcessoFromArgs(args);
          if (!targetAcesso || !verifiedUser.allowedChecklists.includes(targetAcesso)) {
            return res.status(403).json({ error: `Acesso negado (403): Seu perfil não possui permissão para gravar ou editar checklists do setor "${targetAcesso || 'desconhecido'}".` });
          }
        }
        if (/^\s*select\s+/i.test(sql) && !verifiedUser.isAdmin && verifiedUser.allowedChecklists.length === 0) {
          return res.status(403).json({ error: 'Acesso negado (403): Seu perfil não possui permissão para visualizar checklists do pátio.' });
        }
      }

      if (lowerSql.includes('user_preferences') && !isDdl && !userPrefsAvatarColumnEnsured) {
        try {
          await client.execute(
            'CREATE TABLE IF NOT EXISTS user_preferences (user_email TEXT PRIMARY KEY, favorites TEXT, avatar_config TEXT, updated_at TEXT)'
          );
        } catch (_) {}
        try {
          await client.execute('ALTER TABLE user_preferences ADD COLUMN avatar_config TEXT');
        } catch (_) {}
        userPrefsAvatarColumnEnsured = true;
      }

      const result = await client.execute({ sql, args: Array.isArray(args) ? args : [] });
      let rows = result.rows;
      if (touchesChecklists && !isDdl && !verifiedUser.isAdmin && /^\s*select\s+/i.test(sql)) {
        rows = filterChecklistRowsForUser(rows, verifiedUser.allowedChecklists);
      }
      if (/\b(capri_users|users)\b/i.test(sql) && /^\s*select\s+/i.test(sql)) {
        rows = (rows || []).map(sanitizeSensitiveUserRow);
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
      for (const s of statements) {
        const sSql = String(typeof s === 'string' ? s : s?.sql || '');
        const batchSafetyError = validateSqlSafety(sSql, verifiedUser);
        if (batchSafetyError) {
          return res.status(403).json({ error: batchSafetyError });
        }
      }
      const checklistStatements = statements.filter((s: any) => {
        const sSql = String(typeof s === 'string' ? s : s?.sql || '');
        return sSql.toLowerCase().includes('patio_checklists') && !/^\s*create\s+(table|index)\s+if\s+not\s+exists/i.test(sSql);
      });
      if (checklistStatements.length > 0 && !verifiedUser.isAdmin) {
        for (const st of checklistStatements) {
          const sSql = String(typeof st === 'string' ? st : st?.sql || '');
          const sArgs = typeof st === 'string' ? [] : (st?.args || []);
          if (/^\s*delete\s+/i.test(sSql)) {
            return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem excluir checklists.' });
          }
          if (/^\s*(insert|replace|update)\s+/i.test(sSql)) {
            const targetAcesso = extractChecklistAcessoFromArgs(sArgs);
            if (!targetAcesso || !verifiedUser.allowedChecklists.includes(targetAcesso)) {
              return res.status(403).json({ error: `Acesso negado (403): Sem permissão para editar checklist de "${targetAcesso || 'desconhecido'}".` });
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
      if (!safeTable) return res.status(400).json({ error: 'Nome de tabela inválido.' });
      if ((safeTable === 'capri_users' || safeTable === 'users') && !verifiedUser.isAdmin) {
        return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem consultar tabelas de usuários.' });
      }
      if (safeTable === 'patio_checklists' && !verifiedUser.isAdmin && verifiedUser.allowedChecklists.length === 0) {
        return res.status(403).json({ error: 'Acesso negado (403): Sem permissão para visualizar checklists.' });
      }
      const parsedLimit = Number(body.limit);
      const limit = Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.min(Math.floor(parsedLimit), 10000)
        : 2000;
      const orderColumn = body.orderColumn ? String(body.orderColumn).replace(/[^a-zA-Z0-9_]/g, '') : null;
      const orderDir = body.orderDir === 'ASC' ? 'ASC' : 'DESC';

      let query = `SELECT * FROM ${safeTable}`;
      if (orderColumn) {
        query += ` ORDER BY ${orderColumn} ${orderDir}`;
      }
      query += ` LIMIT ${limit}`;

      const rs = await client.execute({ sql: query, args: [] });
      let rows = (safeTable === 'patio_checklists' && !verifiedUser.isAdmin)
        ? filterChecklistRowsForUser(rs.rows, verifiedUser.allowedChecklists)
        : rs.rows;
      if (safeTable === 'capri_users' || safeTable === 'users') {
        rows = (rows || []).map(sanitizeSensitiveUserRow);
      }
      return res.status(200).json({ success: true, rows });
    }

    // 4. Ações rápidas de exclusão por ID
    if (action === 'delete_by_id') {
      if (!table || !id) return res.status(400).json({ error: 'Tabela e ID obrigatórios.' });
      const safeTable = String(table).replace(/[^a-zA-Z0-9_]/g, '');
      if (!safeTable) return res.status(400).json({ error: 'Nome de tabela inválido.' });
      if ((safeTable === 'capri_users' || safeTable === 'users') && (!verifiedUser.isAdmin || !verifiedUser.verifiedByToken)) {
        return res.status(verifiedUser.isAdmin ? 401 : 403).json({
          error: verifiedUser.isAdmin
            ? 'Token de sessão ausente ou expirado. Faça login novamente para excluir usuários.'
            : 'Acesso negado (403): Apenas administradores podem excluir usuários.'
        });
      }
      if ((safeTable === 'capri_users' || safeTable === 'users') && String(id).trim() === 'master_developments_admin') {
        return res.status(403).json({ error: 'Operação negada (403): A conta Master não pode ser excluída.' });
      }
      if (safeTable === 'patio_checklists' && !verifiedUser.isAdmin) {
        return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem excluir checklists.' });
      }
      if (
        (RESTRICTED_FINANCE_TABLES as readonly string[]).includes(safeTable) ||
        (RESTRICTED_AUDIT_TABLES as readonly string[]).includes(safeTable)
      ) {
        if (!verifiedUser.isAdmin) {
          return res.status(403).json({ error: `Acesso negado (403): Exclusão direta bloqueada na tabela "${safeTable}".` });
        }
        if (!verifiedUser.verifiedByToken) {
          return res.status(401).json({ error: 'Token de sessão ausente ou expirado. Faça login novamente.' });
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
