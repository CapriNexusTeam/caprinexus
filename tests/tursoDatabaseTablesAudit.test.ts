import { describe, it, expect } from 'vitest';
import { getTursoClient } from '../src/services/tursoService';

describe('Auditoria Completa de Tabelas no Turso libSQL', () => {
  it('deve listar todas as tabelas e confirmar existência das tabelas de RDV', async () => {
    const client = getTursoClient();
    expect(client).toBeDefined();
    if (!client) return;

    const tablesRes = await client.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name ASC;");
    const tableNames = tablesRes.rows.map(r => String(r.name));

    expect(tableNames).toContain('rdv_records');
    expect(tableNames).toContain('rdv_logs');
    expect(tableNames).toContain('rdv_sugestoes');
    expect(tableNames).toContain('rdv_colaboradores_pix');
  });
});
