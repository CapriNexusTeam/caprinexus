// tests/tursoWilianScanAudit.test.ts
// Varredura direta e auditoria completa no banco Turso procurando registros e logs de Wilian/Willian

import { describe, it, expect } from 'vitest';
import { getTursoClient } from '../src/services/tursoService';

describe('Auditoria Específica de Lançamentos e Logs do Wilian no Turso libSQL', () => {
  it('deve consultar todas as linhas de rdv_records e rdv_logs em busca de Wilian', async () => {
    const client = getTursoClient();
    expect(client).toBeDefined();
    if (!client) return;

    // 1. Consulta todas as linhas de rdv_records
    const recordsRes = await client.execute("SELECT * FROM rdv_records;");
    console.log(`[TURSO AUDIT] Total de linhas em rdv_records: ${recordsRes.rows.length}`);
    for (const row of recordsRes.rows) {
      console.log('[TURSO RECORD]:', JSON.stringify({
        id: row.id,
        num_rdv: row.num_rdv,
        date: row.date,
        collaborator_name: row.collaborator_name,
        created_by: row.created_by,
        criado_por_usuario_id: row.criado_por_usuario_id,
        destination: row.destination,
        distance_km: row.distance_km,
        payment_status: row.payment_status
      }));
    }

    // 2. Busca específica por Wilian / Willian em rdv_records
    const wilianRecordsRes = await client.execute(`
      SELECT * FROM rdv_records 
      WHERE 
        LOWER(collaborator_name) LIKE '%wilian%' 
        OR LOWER(collaborator_name) LIKE '%willian%' 
        OR LOWER(created_by) LIKE '%wilian%' 
        OR LOWER(created_by) LIKE '%willian%' 
        OR LOWER(COALESCE(raw_data, '')) LIKE '%wilian%' 
        OR LOWER(COALESCE(raw_data, '')) LIKE '%willian%';
    `);
    console.log(`[TURSO AUDIT] Registros encontrados com menção a Wilian/Willian: ${wilianRecordsRes.rows.length}`);

    // 3. Consulta todas as linhas de rdv_logs
    const logsRes = await client.execute("SELECT * FROM rdv_logs ORDER BY id DESC;");
    console.log(`[TURSO AUDIT] Total de linhas em rdv_logs: ${logsRes.rows.length}`);
    for (const row of logsRes.rows) {
      console.log('[TURSO LOG]:', JSON.stringify(row));
    }

    // 4. Busca específica por Wilian / Willian em rdv_logs
    const wilianLogsRes = await client.execute(`
      SELECT * FROM rdv_logs 
      WHERE 
        LOWER(user) LIKE '%wilian%' 
        OR LOWER(user) LIKE '%willian%' 
        OR LOWER(description) LIKE '%wilian%' 
        OR LOWER(description) LIKE '%willian%' 
        OR LOWER(COALESCE(raw_data, '')) LIKE '%wilian%' 
        OR LOWER(COALESCE(raw_data, '')) LIKE '%willian%';
    `);
    console.log(`[TURSO AUDIT] Logs encontrados com menção a Wilian/Willian: ${wilianLogsRes.rows.length}`);
  });
});
