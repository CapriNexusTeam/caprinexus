// tests/tursoMigrationIndices.test.ts
// Script de Migração e Criação de Índices Estratégicos no Turso libSQL
// Executa DDL uma única vez, eliminando o gargalo de travas de runtime.

import { describe, it, expect } from 'vitest';
import { createClient } from '@libsql/client/web';

const RAW_TURSO_URL = process.env.TURSO_DATABASE_URL || process.env.VITE_TURSO_DATABASE_URL || 'https://capri-nexus-db-wilianjcr.aws-us-east-1.turso.io';
const TURSO_URL = String(RAW_TURSO_URL).replace('libsql://', 'https://');
const TURSO_TOKEN = process.env.TURSO_AUTH_TOKEN || process.env.VITE_TURSO_AUTH_TOKEN || 'eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9.eyJhIjoicnciLCJpYXQiOjE3OTA1OTg2NDUsImlkIjoiMDFhMGU3ZmQtM2IwMS03ZTAyLTk5YzQtZmUxZmU5M2FjNmE4Iiwia2lkIjoiOEJCeTk2QkpSUll1bjVtbFY2V0NWNGwydFlsV0xWTDJJNjBweng3SkdoZyIsInJpZCI6IjI4YzJiMmVjLTJkY2MtNDIzNy1hYjAzLTg1NGRjZjdmNjgxNyJ9.dAZSe7nsqnHog2iMV9d-XfHFSO0AtsbicmwXjZbFGIYUN-L_f9BcWeA_N46IhKMvzzDJWlwJ21penMtrAQgJBQ';

describe('Migração Estrutural e Criação de Índices no Turso libSQL', () => {
  it('deve garantir a existência de tabelas e criar os índices estratégicos sem erros', async () => {
    const client = createClient({
      url: TURSO_URL,
      authToken: TURSO_TOKEN
    });

    // 1. Criação de tabelas principais se ainda não existirem
    await client.batch([
      {
        sql: `
          CREATE TABLE IF NOT EXISTS rdv_records (
            id TEXT PRIMARY KEY,
            num_rdv TEXT,
            date TEXT,
            collaborator_id TEXT,
            collaborator_name TEXT,
            collaborator_role TEXT,
            collaborator_department TEXT,
            destination TEXT,
            distance_km REAL,
            vehicle_type TEXT,
            vehicle TEXT,
            reason TEXT,
            notes TEXT,
            pix_type TEXT,
            pix_key TEXT,
            payment_status TEXT,
            created_at TEXT,
            created_by TEXT,
            criado_por_usuario_id TEXT,
            created_by_user_id TEXT,
            updated_at TEXT,
            updated_by TEXT,
            paid_at TEXT,
            paid_by TEXT,
            raw_data TEXT
          );
        `,
        args: []
      },
      {
        sql: `
          CREATE TABLE IF NOT EXISTS rdv_logs (
            id TEXT PRIMARY KEY,
            timestamp TEXT,
            user TEXT,
            action TEXT,
            description TEXT,
            rdv_id TEXT,
            num_rdv TEXT,
            raw_data TEXT
          );
        `,
        args: []
      },
      {
        sql: `
          CREATE TABLE IF NOT EXISTS boletim_producao (
            id TEXT PRIMARY KEY,
            data TEXT,
            turno TEXT,
            horaEntrada TEXT,
            horaIntervalo TEXT,
            horaSaida TEXT,
            jornadaTotal TEXT,
            setor TEXT,
            atividade TEXT,
            qtddSacas REAL,
            numGuia TEXT,
            horasProducao TEXT,
            horasSemProducao TEXT,
            motivoParada TEXT,
            numColab INTEGER,
            detalhes TEXT,
            tipoOperacao TEXT,
            clienteTerceiro TEXT,
            sacasPorHora REAL,
            taxaUtilizacao REAL,
            createdAt TEXT,
            updatedAt TEXT,
            raw_data TEXT
          );
        `,
        args: []
      },
      {
        sql: `
          CREATE TABLE IF NOT EXISTS patio_documentacao (
            id TEXT PRIMARY KEY,
            contract TEXT,
            reference TEXT,
            booking TEXT,
            vessel TEXT,
            destination TEXT,
            oic TEXT,
            container TEXT,
            truck TEXT,
            driver TEXT,
            status TEXT,
            date TEXT,
            criado_em TEXT,
            atualizado_em TEXT,
            photos_count INTEGER DEFAULT 0,
            raw_data TEXT
          );
        `,
        args: []
      }
    ]);

    // 2. Criação de Índices Estratégicos de Escalabilidade
    const indexResults = await client.batch([
      {
        sql: 'CREATE INDEX IF NOT EXISTS idx_rdv_records_date ON rdv_records(date DESC, created_at DESC);',
        args: []
      },
      {
        sql: 'CREATE INDEX IF NOT EXISTS idx_rdv_records_colab ON rdv_records(collaborator_id);',
        args: []
      },
      {
        sql: 'CREATE INDEX IF NOT EXISTS idx_boletim_producao_data ON boletim_producao(data DESC);',
        args: []
      },
      {
        sql: 'CREATE INDEX IF NOT EXISTS idx_rdv_logs_timestamp ON rdv_logs(timestamp DESC);',
        args: []
      },
      {
        sql: 'CREATE INDEX IF NOT EXISTS idx_patio_doc_date ON patio_documentacao(date DESC, criado_em DESC);',
        args: []
      }
    ]);

    expect(indexResults).toBeDefined();

    // 3. Validação dos índices criados consultando sqlite_master
    const masterIndices = await client.execute({
      sql: `SELECT name, tbl_name FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_%';`,
      args: []
    });

    const indexNames = masterIndices.rows.map(r => String(r.name));
    console.log('[Turso Migration] Índices ativos no banco:', indexNames);

    expect(indexNames).toContain('idx_rdv_records_date');
    expect(indexNames).toContain('idx_rdv_records_colab');
    expect(indexNames).toContain('idx_boletim_producao_data');
    expect(indexNames).toContain('idx_rdv_logs_timestamp');
    expect(indexNames).toContain('idx_patio_doc_date');
  }, 30000);
});
