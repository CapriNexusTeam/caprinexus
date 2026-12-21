// api/rdv.ts
// Vercel Serverless Function — Backend Oficial RDV (Relatório de Viagem) com Turso libSQL
// Permite que Administradores registrem e editem RDVs para qualquer colaborador cadastrado.

import {
  applyCorsHeaders,
  authenticateAndLoadUser,
  getSharedTursoClient,
  parseRequestJsonBody
} from './_lib/authMiddleware.js';

export const config = {
  maxDuration: 15
};

function getClient() {
  return getSharedTursoClient();
}

function checkCanManageRdv(user: any): boolean {
  if (!user) return false;
  const role = String(user.role || '').toLowerCase().trim();
  const username = String(user.username || '').toLowerCase().trim();
  const email = String(user.email || '').toLowerCase().trim();
  return (
    role === 'admin' ||
    role === 'administrador' ||
    role === 'manutencao' ||
    role === 'control' ||
    role === 'controladoria' ||
    user.isMaster === true ||
    username === 'developments' ||
    email === 'developments@capricorniocoffees.com.br' ||
    user.permissions?.rdv?.includes('manage') ||
    user.permissions?.rdv?.includes('create') ||
    user.permissions?.rdv?.includes('edit') ||
    user.permissions?.rdv?.includes('validate') ||
    user.permissions?.rdv?.includes('view') ||
    user.allowedModules?.includes('rdv') ||
    user.rdvAccess?.viajante === true ||
    user.rdvAccess?.financeiro === true
  );
}

const checkIsAdmin = checkCanManageRdv;

export default async function handler(req: any, res: any) {
  applyCorsHeaders(req, res, 'GET,OPTIONS,POST,DELETE');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const client = getClient();
  if (!client) {
    return res.status(500).json({ error: 'Configuração do banco de dados Turso ausente ou inválida.' });
  }

  try {
    let parsedBody: Record<string, any> = {};
    if (req.method === 'POST' || req.method === 'DELETE') {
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
    if ((req.method === 'POST' || req.method === 'DELETE') && !authedUser.verifiedByToken) {
      return res.status(401).json({ error: 'Token de sessão assinado obrigatório para alterar ou excluir RDVs. Faça login novamente.' });
    }
    // 1. GET — Listagem de dados
    if (req.method === 'GET') {
      const { type = 'records' } = req.query || {};

      if (type === 'stats' || req.query?.action === 'stats') {
        const countRes = await client.execute("SELECT count(*) as total FROM rdv_records;");
        const total = Number(countRes.rows[0]?.total || 0);
        return res.status(200).json({
          success: true,
          tursoOnline: true,
          totalRecordsInTurso: total
        });
      }

      if (type === 'logs') {
        const rs = await client.execute('SELECT * FROM rdv_logs ORDER BY timestamp DESC LIMIT 500');
        const logs = rs.rows.map((row: any) => {
          if (row.raw_data) {
            try { return JSON.parse(String(row.raw_data)); } catch (_) {}
          }
          return {
            id: String(row.id),
            timestamp: String(row.timestamp || ''),
            user: String(row.user || ''),
            action: String(row.action || ''),
            description: String(row.description || ''),
            rdvId: row.rdv_id ? String(row.rdv_id) : undefined,
            numRdv: row.num_rdv ? String(row.num_rdv) : undefined
          };
        });
        return res.status(200).json({ success: true, logs });
      }

      if (type === 'sugestoes') {
        const rs = await client.execute('SELECT * FROM rdv_sugestoes ORDER BY created_at DESC');
        const sugestoes = rs.rows.map((row: any) => {
          if (row.raw_data) {
            try { return JSON.parse(String(row.raw_data)); } catch (_) {}
          }
          return {
            id: String(row.id),
            author: String(row.author || 'Anônimo'),
            title: String(row.title || 'Sugestão'),
            description: String(row.description || ''),
            status: String(row.status || 'Pendente'),
            createdAt: String(row.created_at || '')
          };
        });
        return res.status(200).json({ success: true, sugestoes });
      }

      // Default: RDV records
      const rs = await client.execute('SELECT * FROM rdv_records ORDER BY COALESCE(date, created_at) DESC, created_at DESC, id DESC');
      const records = rs.rows.map((row: any) => {
        let baseRecord: any = {};
        if (row.raw_data) {
          try {
            const parsed = JSON.parse(String(row.raw_data));
            if (parsed && typeof parsed === 'object') {
              baseRecord = parsed;
            }
          } catch (_) {}
        }

        const rawDate = String(row.date || baseRecord.date || (row.created_at ? String(row.created_at).split('T')[0] : '') || '');
        let cleanDate = rawDate.trim();
        if (cleanDate.includes('T')) cleanDate = cleanDate.split('T')[0];
        if (cleanDate.includes('/')) {
          const parts = cleanDate.split('/');
          if (parts.length === 3 && parts[2].length === 4) {
            cleanDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
          }
        }

        return {
          ...baseRecord,
          id: String(row.id || baseRecord.id),
          numRdv: String(row.num_rdv || row.numRdv || baseRecord.numRdv || ''),
          date: cleanDate || String(row.date || row.data || row.data_viagem || baseRecord.date || ''),
          collaboratorId: String(row.collaborator_id || row.collaboratorId || row.colaborador_id || baseRecord.collaboratorId || ''),
          collaboratorName: String(row.collaborator_name || row.collaboratorName || row.colaborador_nome || baseRecord.collaboratorName || ''),
          collaboratorRole: String(row.collaborator_role || row.collaboratorRole || row.colaborador_cargo || baseRecord.collaboratorRole || ''),
          collaboratorDepartment: String(row.collaborator_department || row.collaboratorDepartment || row.colaborador_departamento || baseRecord.collaboratorDepartment || ''),
          destination: String(row.destination || row.destino || baseRecord.destination || ''),
          distanceKm: Number(row.distance_km ?? row.distanceKm ?? row.km_total ?? row.distancia_km ?? baseRecord.distanceKm ?? 0),
          vehicleType: String(row.vehicle_type || row.vehicleType || row.tipo_veiculo || baseRecord.vehicleType || 'Carro'),
          vehicleOwnership: 'PROPRIO',
          vehicle: String(row.vehicle || row.veiculo || baseRecord.vehicle || 'Carro'),
          reason: String(row.reason || row.motivo || baseRecord.reason || ''),
          notes: String(row.notes ?? row.observacoes ?? baseRecord.notes ?? ''),
          pixType: String(row.pix_type || row.pixType || row.tipo_pix || baseRecord.pixType || 'CPF'),
          pixKey: String(row.pix_key ?? row.pixKey ?? row.chave_pix ?? baseRecord.pixKey ?? ''),
          paymentStatus: String(row.payment_status || row.paymentStatus || row.status_pagamento || baseRecord.paymentStatus || 'PENDING_PAYMENT'),
          createdAt: String(row.created_at || row.createdAt || baseRecord.createdAt || ''),
          createdBy: String(row.created_by || row.createdBy || baseRecord.createdBy || ''),
          criadoPorUsuarioId: String(row.criado_por_usuario_id || row.criadoPorUsuarioId || baseRecord.criadoPorUsuarioId || ''),
          createdByUserId: String(row.created_by_user_id || row.createdByUserId || baseRecord.createdByUserId || ''),
          updatedAt: row.updated_at ? String(row.updated_at) : (row.updatedAt ? String(row.updatedAt) : baseRecord.updatedAt),
          updatedBy: row.updated_by ? String(row.updated_by) : (row.updatedBy ? String(row.updatedBy) : baseRecord.updatedBy),
          paidAt: row.paid_at ? String(row.paid_at) : (row.paidAt ? String(row.paidAt) : baseRecord.paidAt),
          paidBy: row.paid_by ? String(row.paid_by) : (row.paidBy ? String(row.paidBy) : baseRecord.paidBy)
        };
      });

      return res.status(200).json({ success: true, records, data: records, items: records });
    }

    // 2. DELETE — Exclusão de RDV
    if (req.method === 'DELETE') {
      const id = String(req.query?.id || parsedBody?.id || '').trim();
      if (!id) {
        return res.status(400).json({ error: 'ID do RDV obrigatório para exclusão.' });
      }

      const isAdminDel = authedUser.isAdmin || checkIsAdmin(authedUser);
      const isFinanceDel =
        isAdminDel ||
        authedUser.rdvAccess?.financeiro === true ||
        (Array.isArray(authedUser.permissions?.despesas_viagem) &&
          (authedUser.permissions.despesas_viagem.includes('approve') ||
            authedUser.permissions.despesas_viagem.includes('validate')));

      const existingRs = await client.execute({
        sql: 'SELECT id, collaborator_id, created_by_user_id, criado_por_usuario_id, payment_status FROM rdv_records WHERE id = ? LIMIT 1',
        args: [id]
      });
      const existingRow: any = existingRs.rows?.[0] || null;
      if (existingRow && !isAdminDel) {
        const callerColabId = String(parsedBody?.user?.collaboratorId || '').trim();
        const isOwner =
          (callerColabId && String(existingRow.collaborator_id || '') === callerColabId) ||
          String(existingRow.created_by_user_id || '') === authedUser.id ||
          String(existingRow.criado_por_usuario_id || '') === authedUser.id;
        if (!isOwner) {
          return res.status(403).json({ error: 'Acesso negado (403): Você só pode excluir seus próprios RDVs.' });
        }
        const payStatus = String(existingRow.payment_status || '').toUpperCase();
        if (!isFinanceDel && (payStatus === 'PAID' || payStatus === 'APPROVED')) {
          return res.status(403).json({ error: 'Acesso negado (403): RDVs já aprovados ou pagos não podem ser excluídos.' });
        }
      }

      await client.execute({
        sql: 'DELETE FROM rdv_records WHERE id = ?',
        args: [id]
      });

      return res.status(200).json({ success: true, message: 'RDV excluído com sucesso do Turso.' });
    }

    // 3. POST — Operações de Escrita
    if (req.method === 'POST') {
      const body = parsedBody;
      const { action = 'save_rdv', user, record, updateColabPix, log, sugestao, id } = body;

      const isAdmin = authedUser.isAdmin || checkIsAdmin(authedUser);
      const isFinanceAuth =
        isAdmin ||
        authedUser.rdvAccess?.financeiro === true ||
        (Array.isArray(authedUser.permissions?.despesas_viagem) &&
          (authedUser.permissions.despesas_viagem.includes('approve') ||
            authedUser.permissions.despesas_viagem.includes('validate')));

      // 3.1 Gravação / Atualização de RDV
      if (action === 'save_rdv') {
        if (!record || !record.id) {
          return res.status(400).json({ error: 'Dados do registro de RDV inválidos.' });
        }

        const requestedPayStatus = String(record.paymentStatus || '').toUpperCase();
        if (
          !isFinanceAuth &&
          (['PAID', 'APPROVED', 'REJECTED'].includes(requestedPayStatus) || Boolean(record.paidAt || record.paidBy))
        ) {
          return res.status(403).json({
            error: 'Acesso negado: apenas Conferência Financeira ou Administrador pode validar pagamento, aprovar ou reprovar RDV.'
          });
        }

        // Regra de Permissão:
        // Administrador pode registrar para qualquer colaborador.
        // Usuário comum DEVE ter vínculo ativo e só pode registrar para o próprio colaborador vinculado.
        if (!isAdmin) {
          const userColabId = user?.collaboratorId;
          if (!userColabId || record.collaboratorId !== userColabId) {
            return res.status(403).json({
              error: 'Acesso negado: Somente administradores têm permissão para lançar RDV em nome de outros colaboradores ou sem vínculo ativo.'
            });
          }
        }

        const nowIso = new Date().toISOString();
        const createdAt = record.createdAt || nowIso;
        const updatedAt = record.updatedAt || nowIso;
        const rawData = JSON.stringify({ ...record, createdAt, updatedAt });

        await client.execute({
          sql: `
            INSERT OR REPLACE INTO rdv_records (
              id, num_rdv, date, collaborator_id, collaborator_name, collaborator_role,
              collaborator_department, destination, distance_km, vehicle_type, vehicle,
              reason, notes, pix_type, pix_key, payment_status, created_at, created_by,
              criado_por_usuario_id, created_by_user_id, updated_at, updated_by, paid_at, paid_by, raw_data
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          args: [
            record.id,
            record.numRdv || '',
            record.date || '',
            record.collaboratorId || '',
            record.collaboratorName || '',
            record.collaboratorRole || '',
            record.collaboratorDepartment || '',
            record.destination || '',
            Number(record.distanceKm || 0),
            record.vehicleType || 'Carro',
            record.vehicle || '',
            record.reason || '',
            record.notes || '',
            record.pixType || 'CPF',
            record.pixKey || '',
            record.paymentStatus || 'PENDING_PAYMENT',
            createdAt,
            record.createdBy || 'Sistema',
            record.criadoPorUsuarioId || record.createdByUserId || (user?.id || ''),
            record.createdByUserId || record.criadoPorUsuarioId || (user?.id || ''),
            updatedAt,
            record.updatedBy || '',
            record.paidAt || '',
            record.paidBy || '',
            rawData
          ]
        });

        // Atualização da chave PIX no cadastro do colaborador caso solicitado
        if (updateColabPix && updateColabPix.collaboratorId) {
          const userIdentifier = user?.username || user?.email || 'Administrador';
          await client.execute({
            sql: `
              INSERT OR REPLACE INTO rdv_colaboradores_pix (
                collaborator_id, pix_type, pix_key, updated_at, updated_by
              ) VALUES (?, ?, ?, ?, ?)
            `,
            args: [
              updateColabPix.collaboratorId,
              updateColabPix.pixType || '',
              updateColabPix.pixKey || '',
              nowIso,
              userIdentifier
            ]
          });
        }

        return res.status(200).json({ success: true, message: 'RDV gravado com sucesso no Turso.' });
      }

      // 3.2 Exclusão de RDV
      if (action === 'delete_rdv') {
        const deleteId = String(id || record?.id || '').trim();
        if (!deleteId) return res.status(400).json({ error: 'ID do registro ausente.' });

        const existingRs = await client.execute({
          sql: 'SELECT id, collaborator_id, created_by_user_id, criado_por_usuario_id, payment_status FROM rdv_records WHERE id = ? LIMIT 1',
          args: [deleteId]
        });
        const existingRow: any = existingRs.rows?.[0] || null;
        if (existingRow && !isAdmin) {
          const callerColabId = String(user?.collaboratorId || '').trim();
          const isOwner =
            (callerColabId && String(existingRow.collaborator_id || '') === callerColabId) ||
            String(existingRow.created_by_user_id || '') === authedUser.id ||
            String(existingRow.criado_por_usuario_id || '') === authedUser.id;
          if (!isOwner) {
            return res.status(403).json({ error: 'Acesso negado (403): Você só pode excluir seus próprios RDVs.' });
          }
          const payStatus = String(existingRow.payment_status || '').toUpperCase();
          if (!isFinanceAuth && (payStatus === 'PAID' || payStatus === 'APPROVED')) {
            return res.status(403).json({ error: 'Acesso negado (403): RDVs já aprovados ou pagos não podem ser excluídos.' });
          }
        }

        await client.execute({
          sql: 'DELETE FROM rdv_records WHERE id = ?',
          args: [deleteId]
        });

        return res.status(200).json({ success: true, message: 'RDV excluído do Turso.' });
      }

      // 3.3 Atualização de PIX do Colaborador
      if (action === 'update_pix') {
        const targetColabId = updateColabPix?.collaboratorId || record?.collaboratorId;
        const targetPixType = updateColabPix?.pixType || record?.pixType;
        const targetPixKey = updateColabPix?.pixKey || record?.pixKey;

        if (!targetColabId) return res.status(400).json({ error: 'collaboratorId obrigatório.' });
        if (!isAdmin && (!user?.collaboratorId || String(targetColabId) !== String(user.collaboratorId))) {
          return res.status(403).json({ error: 'Acesso negado (403): Apenas administradores podem alterar a chave PIX de outro colaborador.' });
        }

        await client.execute({
          sql: `
            INSERT OR REPLACE INTO rdv_colaboradores_pix (
              collaborator_id, pix_type, pix_key, updated_at, updated_by
            ) VALUES (?, ?, ?, ?, ?)
          `,
          args: [targetColabId, targetPixType || '', targetPixKey || '', new Date().toISOString(), user?.username || 'Sistema']
        });

        return res.status(200).json({ success: true, message: 'Chave PIX atualizada no Turso.' });
      }

      // 3.3 Status e Estatísticas Rápidas do Banco Turso
      if (action === 'get_stats') {
        const countRes = await client.execute("SELECT count(*) as total FROM rdv_records;");
        const total = Number(countRes.rows[0]?.total || 0);
        return res.status(200).json({
          success: true,
          tursoOnline: true,
          totalRecordsInTurso: total
        });
      }

      // 3.4 Sincronização em Lote de Registros Locais (localStorage -> Turso)
      if (action === 'sync_local_rdvs') {
        const rawRecords: any[] = Array.isArray(body.records) ? body.records : [];
        if (rawRecords.length === 0) {
          return res.status(200).json({ success: true, count: 0, errors: [], message: 'Nenhum registro para sincronizar.' });
        }

        const nowIso = new Date().toISOString();
        const batchStatements = rawRecords
          .filter(r => r && typeof r === 'object')
          .map((r, index) => {
            const id = String(r.id || r._id || r.id_rdv || `rdv-sync-${Date.now()}-${index}-${Math.random().toString(36).substring(2, 6)}`);
            const createdAt = r.createdAt || r.created_at || nowIso;
            const updatedAt = r.updatedAt || r.updated_at || nowIso;
            const distance = Number(r.distanceKm ?? r.distance_km ?? r.kmTotal ?? r.km_total ?? r.km ?? r.kmRodado ?? r.quilometragem ?? 0);
            const rawData = JSON.stringify({ ...r, id, createdAt, updatedAt, distanceKm: distance });

            return {
              sql: `
                INSERT OR REPLACE INTO rdv_records (
                  id, num_rdv, date, collaborator_id, collaborator_name, collaborator_role,
                  collaborator_department, destination, distance_km, vehicle_type, vehicle,
                  reason, notes, pix_type, pix_key, payment_status, created_at, created_by,
                  criado_por_usuario_id, created_by_user_id, updated_at, updated_by, paid_at, paid_by, raw_data
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `,
              args: [
                id,
                r.numRdv || r.num_rdv || r.numeroRdv || '',
                r.date || r.data || r.data_viagem || '',
                r.collaboratorId || r.collaborator_id || '',
                r.collaboratorName || r.collaborator_name || r.colaboradorNome || r.colaborador || r.motorista || 'Colaborador',
                r.collaboratorRole || r.collaborator_role || r.colaborador_cargo || '',
                r.collaboratorDepartment || r.collaborator_department || r.colaborador_departamento || '',
                r.destination || r.destino || r.cidade || 'Destino',
                isNaN(distance) ? 0 : distance,
                r.vehicleType || r.vehicle_type || 'Carro',
                r.vehicle || r.veiculo || 'Carro',
                r.reason || r.motivo || 'Viagem técnica',
                r.notes || r.observacoes || '',
                r.pixType || r.pix_type || 'CPF',
                r.pixKey || r.pix_key || '',
                r.paymentStatus || r.payment_status || 'PENDING_PAYMENT',
                createdAt,
                r.createdBy || r.created_by || 'Sistema',
                r.criadoPorUsuarioId || r.createdByUserId || (user?.id || ''),
                r.createdByUserId || r.criadoPorUsuarioId || (user?.id || ''),
                updatedAt,
                r.updatedBy || r.updated_by || '',
                r.paidAt || r.paid_at || '',
                r.paidBy || r.paid_by || '',
                rawData
              ]
            };
          });

        if (batchStatements.length === 0) {
          return res.status(200).json({ success: true, count: 0, errors: [], message: 'Nenhum registro válido identificado.' });
        }

        // Tenta batch primeiro para alto desempenho
        try {
          await client.batch(batchStatements);
          return res.status(200).json({
            success: true,
            count: batchStatements.length,
            errors: [],
            message: `${batchStatements.length} registro(s) sincronizado(s) no Turso com sucesso.`
          });
        } catch (batchErr: any) {
          console.warn('[API RDV] Falha no envio em lote, processando inserção individual resiliente:', batchErr?.message);
          let successCount = 0;
          const errorsList: string[] = [];

          for (const stmt of batchStatements) {
            try {
              await client.execute(stmt);
              successCount++;
            } catch (singleErr: any) {
              errorsList.push(`Falha no registro ${stmt.args[0]}: ${singleErr?.message || singleErr}`);
            }
          }

          return res.status(200).json({
            success: successCount > 0,
            count: successCount,
            totalRequested: batchStatements.length,
            errors: errorsList,
            message: `${successCount} de ${batchStatements.length} registro(s) sincronizado(s) no Turso.`
          });
        }
      }

      // 3.5 Logs de Auditoria
      if (action === 'save_log') {
        if (!log || !log.id) return res.status(400).json({ error: 'Dados de log ausentes.' });

        await client.execute({
          sql: `
            INSERT OR REPLACE INTO rdv_logs (
              id, timestamp, user, action, description, rdv_id, num_rdv, raw_data
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `,
          args: [
            log.id,
            log.timestamp || new Date().toISOString(),
            log.user || 'Sistema',
            log.action || '',
            log.description || '',
            log.rdvId || '',
            log.numRdv || '',
            JSON.stringify(log)
          ]
        });

        return res.status(200).json({ success: true });
      }

      // 3.5 Sugestões
      if (action === 'save_sugestao') {
        if (!sugestao || !sugestao.id) return res.status(400).json({ error: 'Dados da sugestão ausentes.' });

        await client.execute({
          sql: `
            INSERT OR REPLACE INTO rdv_sugestoes (
              id, author, title, description, status, created_at, raw_data
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
          `,
          args: [
            sugestao.id,
            sugestao.author || 'Anônimo',
            sugestao.title || '',
            sugestao.description || '',
            sugestao.status || 'Pendente',
            sugestao.createdAt || new Date().toISOString(),
            JSON.stringify(sugestao)
          ]
        });

        return res.status(200).json({ success: true });
      }

      if (action === 'delete_sugestao') {
        const delSugId = id || sugestao?.id;
        if (!delSugId) return res.status(400).json({ error: 'ID da sugestão ausente.' });

        await client.execute({
          sql: 'DELETE FROM rdv_sugestoes WHERE id = ?',
          args: [delSugId]
        });

        return res.status(200).json({ success: true });
      }

      return res.status(400).json({ error: `Ação "${action}" desconhecida.` });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (error: any) {
    console.error('[API RDV] Erro durante o processamento da requisição:', error);
    return res.status(500).json({ error: error?.message || 'Erro interno no servidor Vercel / Turso.' });
  }
}
