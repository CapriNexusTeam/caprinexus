import { createClient } from '@libsql/client/web';
import { ProductionEntry } from '../types';
import {
  DocumentacaoEmbarque,
  VeiculoPatio,
  RegistroChecklistAcesso,
  CadastroMotoristaHistorico
} from '../components/patioLogistica/types';
import { RdvRecord, RdvLogItem, RdvSugestaoItem } from '../components/rdv/types/rdv';

const metaEnv = (import.meta as any).env || {};
const RAW_TURSO_URL = metaEnv.VITE_TURSO_DATABASE_URL || '';
const TURSO_URL = String(RAW_TURSO_URL).replace('libsql://', 'https://');
// SEGURANÇA: Token do Turso nunca deve ficar hardcoded no bundle do cliente
const TURSO_TOKEN = metaEnv.VITE_TURSO_AUTH_TOKEN || '';

export interface TursoClientFacade {
  execute(query: { sql: string; args?: any[] } | string): Promise<{ rows: any[]; columns: string[]; rowsAffected: number }>;
  batch(statements: Array<{ sql: string; args?: any[] } | string>): Promise<any[]>;
}

let tursoClientFacade: TursoClientFacade | null = null;

function getTursoAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    if (typeof window !== 'undefined') {
      const rawUser = localStorage.getItem('talos_auth_user_v2');
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        const sessionPayload = {
          id: parsed?.id || '',
          username: parsed?.username || '',
          email: parsed?.email || '',
          role: parsed?.role || '',
          isMaster: Boolean(parsed?.isMaster),
          permissions: parsed?.permissions || {},
          allowedModules: Array.isArray(parsed?.allowedModules) ? parsed.allowedModules : []
        };
        headers['X-Capri-User'] = encodeURIComponent(JSON.stringify(sessionPayload));
      }
    }
  } catch (_) { }
  return headers;
}

export function getTursoClient(): TursoClientFacade {
  if (tursoClientFacade) return tursoClientFacade;

  const directClient = (TURSO_URL && TURSO_TOKEN)
    ? createClient({ url: TURSO_URL, authToken: TURSO_TOKEN })
    : null;

  tursoClientFacade = {
    async execute(query: { sql: string; args?: any[] } | string) {
      const sql = typeof query === 'string' ? query : query.sql;
      const args = typeof query === 'string' ? [] : (query.args || []);

      // 1. Tenta rota serverless segura (sem expor credenciais no navegador)
      try {
        const headers = getTursoAuthHeaders();
        const res = await fetch('/api/turso', {
          method: 'POST',
          headers,
          body: JSON.stringify({ action: 'execute', sql, args })
        });
        if (res.status === 401 || res.status === 403) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson?.error || 'Acesso negado (403): Permissão insuficiente para esta operação.');
        }
        if (res.ok) {
          const json = await res.json();
          if (json.success) {
            return {
              rows: json.rows || [],
              columns: json.columns || [],
              rowsAffected: json.rowsAffected || 0
            };
          }
        }
      } catch (apiErr: any) {
        if (apiErr?.message?.includes('403') || apiErr?.message?.includes('Acesso negado')) {
          throw apiErr;
        }
        // Fallback local se directClient estiver disponível
      }

      if (directClient) {
        const r = await directClient.execute(query as any);
        return {
          rows: r.rows as any[],
          columns: r.columns as any[],
          rowsAffected: r.rowsAffected || 0
        };
      }

      return { rows: [], columns: [], rowsAffected: 0 };
    },

    async batch(statements: Array<{ sql: string; args?: any[] } | string>) {
      const normalized = statements.map(s => typeof s === 'string' ? { sql: s, args: [] } : s);

      try {
        const headers = getTursoAuthHeaders();
        const res = await fetch('/api/turso', {
          method: 'POST',
          headers,
          body: JSON.stringify({ action: 'batch', statements: normalized })
        });
        if (res.status === 401 || res.status === 403) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson?.error || 'Acesso negado (403): Permissão insuficiente para esta operação.');
        }
        if (res.ok) {
          const json = await res.json();
          if (json.success) {
            return json.results || [];
          }
        }
      } catch (apiErr: any) {
        if (apiErr?.message?.includes('403') || apiErr?.message?.includes('Acesso negado')) {
          throw apiErr;
        }
        // Fallback
      }

      if (directClient) {
        return await directClient.batch(statements as any);
      }

      return [];
    }
  };

  return tursoClientFacade;
}

export function isTursoConfigured(): boolean {
  // Operações agora são mediadas com segurança pela rota /api/turso na Vercel
  return true;
}

export async function fetchCollectionFromTurso<T = any>(collectionName: string, limit = 5000): Promise<T[]> {
  try {
    const headers = getTursoAuthHeaders();
    const res = await fetch('/api/turso', {
      method: 'POST',
      headers,
      body: JSON.stringify({ action: 'fetch_collection', collection: collectionName, limit })
    });
    if (res.ok) {
      const json = await res.json();
      if (json.success && Array.isArray(json.rows)) {
        return json.rows as T[];
      }
    }
  } catch (_) { }

  try {
    const client = getTursoClient();
    const rs = await client.execute({
      sql: 'SELECT doc_id, area, status, created_at, updated_at, raw_data FROM capri_collection_docs WHERE collection_name = ? ORDER BY updated_at DESC, doc_id ASC LIMIT ?',
      args: [collectionName, limit]
    });
    return (rs.rows || []).map((row: any) => {
      let parsed: Record<string, any> = {};
      if (row.raw_data) {
        try {
          parsed = JSON.parse(String(row.raw_data));
        } catch (_) { }
      }
      return {
        ...parsed,
        id: parsed.id ?? String(row.doc_id || '')
      } as T;
    });
  } catch (_) {
    return [];
  }
}

export async function fetchProductionEntriesFromTurso(): Promise<ProductionEntry[]> {
  const client = getTursoClient();
  let rows: any[] = [];
  if (client) {
    try {
      const rs = await client.execute({
        sql: 'SELECT * FROM boletim_producao ORDER BY data DESC, id ASC',
        args: []
      });
      rows = rs.rows || [];
    } catch (_) {
      rows = [];
    }
  }

  if (rows.length === 0) {
    const collDocs = await fetchCollectionFromTurso<any>('boletim_producao');
    return collDocs.map((row: any) => ({
      ...row,
      id: String(row.id || ''),
      data: String(row.data || ''),
      turno: (row.turno || '1º') as '1º' | '2º',
      horaEntrada: String(row.horaEntrada || '07:30'),
      horaIntervalo: String(row.horaIntervalo || '01:08'),
      horaSaida: String(row.horaSaida || '17:30'),
      jornadaTotal: String(row.jornadaTotal || '08:52'),
      setor: row.setor || '',
      atividade: row.atividade || '',
      qtddSacas: Number(row.qtddSacas ?? row.Sacas ?? 0),
      numGuia: String(row.numGuia || ''),
      horasProducao: String(row.horasProducao || '00:00'),
      horasSemProducao: String(row.horasSemProducao || '00:00'),
      motivoParada: String(row.motivoParada || ''),
      numColab: Number(row.numColab || 0),
      detalhes: String(row.detalhes || ''),
      tipoOperacao: (row.tipoOperacao || 'PROPRIA') as 'PROPRIA' | 'TERCEIRO',
      clienteTerceiro: String(row.clienteTerceiro || ''),
      sacasPorHora: Number(row.sacasPorHora || 0),
      taxaUtilizacao: Number(row.taxaUtilizacao || 0),
      createdAt: String(row.createdAt || new Date().toISOString()),
      updatedAt: String(row.updatedAt || new Date().toISOString())
    } as ProductionEntry));
  }

  return rows.map((row: any) => {
      if (row.raw_data) {
        try {
          const parsed = JSON.parse(String(row.raw_data));
          return {
            ...parsed,
            id: String(row.id),
            data: String(row.data),
            setor: row.setor,
            atividade: row.atividade,
            qtddSacas: Number(row.qtddSacas || 0),
            horasProducao: String(row.horasProducao || '00:00'),
            horasSemProducao: String(row.horasSemProducao || '00:00'),
            tipoOperacao: (row.tipoOperacao || 'PROPRIA') as 'PROPRIA' | 'TERCEIRO',
            clienteTerceiro: String(row.clienteTerceiro || ''),
            sacasPorHora: Number(row.sacasPorHora || 0),
            taxaUtilizacao: Number(row.taxaUtilizacao || 0),
            numColab: Number(row.numColab || 0),
            numGuia: String(row.numGuia || ''),
            motivoParada: String(row.motivoParada || ''),
            detalhes: String(row.detalhes || '')
          } as ProductionEntry;
        } catch (e) {
          // Fallback para campos diretos da linha caso JSON falhe
        }
      }
      return {
        id: String(row.id),
        data: String(row.data),
        turno: (row.turno || '1º') as '1º' | '2º',
        horaEntrada: String(row.horaEntrada || '07:30'),
        horaIntervalo: String(row.horaIntervalo || '01:08'),
        horaSaida: String(row.horaSaida || '17:30'),
        jornadaTotal: String(row.jornadaTotal || '08:52'),
        setor: row.setor,
        atividade: row.atividade,
        qtddSacas: Number(row.qtddSacas || 0),
        numGuia: String(row.numGuia || ''),
        horasProducao: String(row.horasProducao || '00:00'),
        horasSemProducao: String(row.horasSemProducao || '00:00'),
        motivoParada: String(row.motivoParada || ''),
        numColab: Number(row.numColab || 0),
        detalhes: String(row.detalhes || ''),
        tipoOperacao: (row.tipoOperacao || 'PROPRIA') as 'PROPRIA' | 'TERCEIRO',
        clienteTerceiro: String(row.clienteTerceiro || ''),
        sacasPorHora: Number(row.sacasPorHora || 0),
        taxaUtilizacao: Number(row.taxaUtilizacao || 0),
        createdAt: String(row.createdAt || new Date().toISOString()),
      updatedAt: String(row.updatedAt || new Date().toISOString())
    } as ProductionEntry;
  });
}

export async function saveProductionEntryToTurso(entry: ProductionEntry): Promise<void> {
    const client = getTursoClient();
    if (!client) return;

    const id = entry.id || `prod-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const updatedAt = new Date().toISOString();
    const entryWithMeta = { ...entry, id, updatedAt };

    await client.execute({
      sql: `
      INSERT OR REPLACE INTO boletim_producao (
        id, data, turno, horaEntrada, horaIntervalo, horaSaida, jornadaTotal,
        setor, atividade, qtddSacas, numGuia, horasProducao, horasSemProducao,
        motivoParada, numColab, detalhes, tipoOperacao, clienteTerceiro,
        sacasPorHora, taxaUtilizacao, createdAt, updatedAt, raw_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      args: [
        id,
        entry.data || '',
        entry.turno || '1º',
        entry.horaEntrada || '07:30',
        entry.horaIntervalo || '01:08',
        entry.horaSaida || '17:30',
        entry.jornadaTotal || '08:52',
        entry.setor || '',
        entry.atividade || '',
        Number(entry.qtddSacas || 0),
        entry.numGuia || '',
        entry.horasProducao || '00:00',
        entry.horasSemProducao || '00:00',
        entry.motivoParada || '',
        Number(entry.numColab || 0),
        entry.detalhes || '',
        entry.tipoOperacao || 'PROPRIA',
        entry.clienteTerceiro || '',
        Number(entry.sacasPorHora || 0),
        Number(entry.taxaUtilizacao || 0),
        entry.createdAt || updatedAt,
        updatedAt,
        JSON.stringify(entryWithMeta)
      ]
    });
  }

  export async function batchSaveProductionEntriesToTurso(entries: ProductionEntry[]): Promise<void> {
    if (!entries || !entries.length) return;
    const client = getTursoClient();
    if (!client) {
      throw new Error('Cliente SQL Turso indisponível ou credenciais de conexão não configuradas.');
    }

    const chunkSize = 100;
    for (let i = 0; i < entries.length; i += chunkSize) {
      const chunk = entries.slice(i, i + chunkSize);
      const statements = chunk.map(entry => {
        const id = entry.id || `prod-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
        const updatedAt = new Date().toISOString();
        const entryWithMeta = { ...entry, id, updatedAt };
        return {
          sql: `
          INSERT OR REPLACE INTO boletim_producao (
            id, data, turno, horaEntrada, horaIntervalo, horaSaida, jornadaTotal,
            setor, atividade, qtddSacas, numGuia, horasProducao, horasSemProducao,
            motivoParada, numColab, detalhes, tipoOperacao, clienteTerceiro,
            sacasPorHora, taxaUtilizacao, createdAt, updatedAt, raw_data
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
          args: [
            id,
            entry.data || '',
            entry.turno || '1º',
            entry.horaEntrada || '07:30',
            entry.horaIntervalo || '01:08',
            entry.horaSaida || '17:30',
            entry.jornadaTotal || '08:52',
            entry.setor || '',
            entry.atividade || '',
            Number(entry.qtddSacas || 0),
            entry.numGuia || '',
            entry.horasProducao || '00:00',
            entry.horasSemProducao || '00:00',
            entry.motivoParada || '',
            Number(entry.numColab || 0),
            entry.detalhes || '',
            entry.tipoOperacao || 'PROPRIA',
            entry.clienteTerceiro || '',
            Number(entry.sacasPorHora || 0),
            Number(entry.taxaUtilizacao || 0),
            entry.createdAt || updatedAt,
            updatedAt,
            JSON.stringify(entryWithMeta)
          ]
        };
      });
      await client.batch(statements);
    }
  }

  export async function deleteProductionEntryFromTurso(id: string): Promise<void> {
    const client = getTursoClient();
    if (!client) return;
    await client.execute({
      sql: 'DELETE FROM boletim_producao WHERE id = ?',
      args: [id]
    });
  }

  export async function batchDeleteProductionEntriesFromTurso(entries: ProductionEntry[]): Promise<void> {
    const client = getTursoClient();
    if (!client || !entries.length) return;
    const statements = entries.map(e => ({
      sql: 'DELETE FROM boletim_producao WHERE id = ?',
      args: [e.id]
    }));
    await client.batch(statements);
  }

  // --- USER PREFERENCES & FAVORITES (SYNC NA NUVEM TURSO) ---

  export async function fetchUserFavoritesFromTurso(userEmail: string): Promise<string[] | null> {
    const client = getTursoClient();
    if (!client || !userEmail) return null;

    try {
      const normalizedEmail = userEmail.toLowerCase().trim();
      const rs = await client.execute({
        sql: 'SELECT favorites FROM user_preferences WHERE user_email = ? LIMIT 1',
        args: [normalizedEmail]
      });

      if (rs.rows && rs.rows.length > 0) {
        const row = rs.rows[0];
        const raw = row.favorites;
        if (raw) {
          return JSON.parse(String(raw));
        }
      }
    } catch (err) {
      console.warn('[Turso] Erro ao buscar favoritos do usuário na nuvem:', err);
    }
    return null;
  }

  export async function saveUserFavoritesToTurso(userEmail: string, favorites: string[]): Promise<void> {
    const client = getTursoClient();
    if (!client || !userEmail) return;

    try {
      const normalizedEmail = userEmail.toLowerCase().trim();
      const updatedAt = new Date().toISOString();
      await client.execute({
        sql: `
        INSERT OR REPLACE INTO user_preferences (user_email, favorites, updated_at)
        VALUES (?, ?, ?)
      `,
        args: [normalizedEmail, JSON.stringify(favorites), updatedAt]
      });
      console.log(`[Turso] Favoritos sincronizados na nuvem para "${normalizedEmail}":`, favorites);
    } catch (err) {
      console.warn('[Turso] Erro ao sincronizar favoritos na nuvem:', err);
    }
  }

  // --- FOG / TERMONEBULIZAÇÃO & DESINFECÇÃO (PERSISTÊNCIA TURSO DB) ---

  export async function initTursoFogTables(): Promise<void> {
    const client = getTursoClient();
    if (!client) return;
    try {
      await client.execute({
        sql: `
        CREATE TABLE IF NOT EXISTS fog_applications (
          id TEXT PRIMARY KEY,
          data TEXT,
          mes INTEGER,
          ano INTEGER,
          tipoServico TEXT,
          galpaoSetor TEXT,
          horaInicio TEXT,
          horaTermino TEXT,
          status TEXT,
          observacoes TEXT,
          dataRealizacao TEXT,
          createdAt TEXT,
          updatedAt TEXT,
          raw_data TEXT
        )
      `,
        args: []
      });
    } catch (err) {
      console.warn('[Turso] Erro ao inicializar tabela fog_applications:', err);
    }
  }

  export async function fetchFogApplicationsFromTurso(): Promise<any[]> {
    const client = getTursoClient();
    if (!client) return [];

    await initTursoFogTables();

    try {
      const rs = await client.execute({
        sql: 'SELECT * FROM fog_applications ORDER BY data DESC, id ASC',
        args: []
      });

      return rs.rows.map((row: any) => {
        if (row.raw_data) {
          try {
            const parsed = JSON.parse(String(row.raw_data));
            return {
              ...parsed,
              id: String(row.id),
              data: String(row.data),
              mes: Number(row.mes || 0),
              ano: Number(row.ano || 0),
              tipoServico: row.tipoServico,
              status: row.status,
              horaInicio: row.horaInicio,
              horaTermino: row.horaTermino,
              observacoes: row.observacoes,
              dataRealizacao: row.dataRealizacao
            };
          } catch { }
        }
        return {
          id: String(row.id),
          data: String(row.data || ''),
          mes: Number(row.mes || 1),
          ano: Number(row.ano || 2026),
          tipoServico: row.tipoServico,
          galpaoSetor: String(row.galpaoSetor || ''),
          horaInicio: String(row.horaInicio || '18:00'),
          horaTermino: String(row.horaTermino || '20:30'),
          status: row.status || 'AGENDADO',
          observacoes: String(row.observacoes || ''),
          dataRealizacao: row.dataRealizacao ? String(row.dataRealizacao) : undefined
        };
      });
    } catch (err) {
      console.warn('[Turso] Erro ao buscar fog_applications:', err);
      return [];
    }
  }

  export async function saveFogApplicationToTurso(app: any): Promise<void> {
    const client = getTursoClient();
    if (!client) return;

    await initTursoFogTables();

    const id = app.id || `fog-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const updatedAt = new Date().toISOString();
    const appWithMeta = { ...app, id, updatedAt };

    const [anoStr, mesStr] = (app.data || '').split('-');
    const ano = app.ano || (anoStr ? parseInt(anoStr, 10) : new Date().getFullYear());
    const mes = app.mes || (mesStr ? parseInt(mesStr, 10) : new Date().getMonth() + 1);

    await client.execute({
      sql: `
      INSERT OR REPLACE INTO fog_applications (
        id, data, mes, ano, tipoServico, galpaoSetor, horaInicio, horaTermino,
        status, observacoes, dataRealizacao, createdAt, updatedAt, raw_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      args: [
        id,
        app.data || '',
        mes,
        ano,
        app.tipoServico || 'Dedetização — Armazém e Portaria',
        app.galpaoSetor || '',
        app.horaInicio || '18:00',
        app.horaTermino || '20:30',
        app.status || 'AGENDADO',
        app.observacoes || '',
        app.dataRealizacao || '',
        updatedAt,
        updatedAt,
        JSON.stringify(appWithMeta)
      ]
    });
  }

  export async function deleteFogApplicationFromTurso(id: string): Promise<void> {
    const client = getTursoClient();
    if (!client) return;
    await initTursoFogTables();
    await client.execute({
      sql: 'DELETE FROM fog_applications WHERE id = ?',
      args: [id]
    });
  }

  export async function batchSaveFogApplicationsToTurso(apps: any[]): Promise<void> {
    const client = getTursoClient();
    if (!client || !apps.length) return;
    await initTursoFogTables();

    const statements = apps.map(app => {
      const id = app.id || `fog-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
      const updatedAt = new Date().toISOString();
      const appWithMeta = { ...app, id, updatedAt };
      const [anoStr, mesStr] = (app.data || '').split('-');
      const ano = app.ano || (anoStr ? parseInt(anoStr, 10) : new Date().getFullYear());
      const mes = app.mes || (mesStr ? parseInt(mesStr, 10) : new Date().getMonth() + 1);

      return {
        sql: `
        INSERT OR REPLACE INTO fog_applications (
          id, data, mes, ano, tipoServico, galpaoSetor, horaInicio, horaTermino,
          status, observacoes, dataRealizacao, createdAt, updatedAt, raw_data
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
        args: [
          id,
          app.data || '',
          mes,
          ano,
          app.tipoServico || 'Dedetização — Armazém e Portaria',
          app.galpaoSetor || '',
          app.horaInicio || '18:00',
          app.horaTermino || '20:30',
          app.status || 'AGENDADO',
          app.observacoes || '',
          app.dataRealizacao || '',
          updatedAt,
          updatedAt,
          JSON.stringify(appWithMeta)
        ]
      };
    });

    await client.batch(statements);
  }

  // ============================================================================
  // ITENS EM REVISÃO (EXCLUSIVO WILIANJCR)
  // ============================================================================

  export async function initTursoRevisaoTable(): Promise<void> {
    const client = getTursoClient();
    if (!client) return;
    try {
      await client.execute({
        sql: `
        CREATE TABLE IF NOT EXISTS itens_em_revisao (
          id TEXT PRIMARY KEY,
          view_key TEXT NOT NULL,
          label TEXT NOT NULL,
          origem TEXT NOT NULL,
          enviado_por TEXT NOT NULL,
          data_envio TEXT NOT NULL,
          status TEXT NOT NULL DEFAULT 'EM_REVISAO',
          observacoes TEXT,
          raw_data TEXT,
          created_at TEXT,
          updated_at TEXT
        );
      `,
        args: []
      });
    } catch (err) {
      console.warn('[Turso] Erro ao inicializar itens_em_revisao:', err);
    }
  }

  function isRevisaoAdminTurso(userIdentifier?: string): boolean {
    const ident = (userIdentifier || '').toLowerCase().trim();
    const isWilian = ident === 'wilianjcr' || ident === 'wilian' || ident.startsWith('wilianjcr@') || ident.startsWith('wilian@');
    const isPedro = ident === 'pedro.silverio' || ident === 'pedro.silvério' || ident.startsWith('pedro.silverio@') || ident.startsWith('pedro.silvério@') || ident.includes('pedro');
    return isWilian || isPedro;
  }

  export async function fetchItensEmRevisaoFromTurso(userIdentifier?: string): Promise<any[]> {
    if (!isRevisaoAdminTurso(userIdentifier)) {
      return [];
    }
    const client = getTursoClient();
    if (!client) return [];

    await initTursoRevisaoTable();
    try {
      const rs = await client.execute({
        sql: `SELECT * FROM itens_em_revisao WHERE status = 'EM_REVISAO' ORDER BY data_envio DESC`,
        args: []
      });

      return rs.rows.map((row: any) => {
        if (row.raw_data) {
          try {
            return JSON.parse(String(row.raw_data));
          } catch { }
        }
        return {
          id: String(row.id),
          viewKey: String(row.view_key),
          label: String(row.label),
          origem: String(row.origem),
          enviadoPor: String(row.enviado_por),
          dataEnvio: String(row.data_envio),
          status: String(row.status || 'EM_REVISAO'),
          observacoes: row.observacoes ? String(row.observacoes) : undefined
        };
      });
    } catch (err) {
      console.warn('[Turso] Erro ao buscar itens_em_revisao:', err);
      return [];
    }
  }

  export async function saveItemEmRevisaoToTurso(item: any, userIdentifier?: string): Promise<void> {
    if (!isRevisaoAdminTurso(userIdentifier)) {
      return;
    }
    const client = getTursoClient();
    if (!client) return;

    await initTursoRevisaoTable();
    const id = item.id || `rev-${item.viewKey}`;
    const now = new Date().toISOString();
    const cleanId = (userIdentifier || '').toLowerCase();
    const defaultRevisor = cleanId.includes('pedro') ? 'Pedro Silvério' : 'Wilian JCR';

    await client.execute({
      sql: `
      INSERT OR REPLACE INTO itens_em_revisao (
        id, view_key, label, origem, enviado_por, data_envio, status,
        observacoes, raw_data, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      args: [
        id,
        item.viewKey,
        item.label,
        item.origem,
        item.enviadoPor || defaultRevisor,
        item.dataEnvio || now,
        item.status || 'EM_REVISAO',
        item.observacoes || '',
        JSON.stringify(item),
        now,
        now
      ]
    });
  }

  export async function deleteItemEmRevisaoFromTurso(id: string, userIdentifier?: string): Promise<void> {
    if (!isRevisaoAdminTurso(userIdentifier)) {
      return;
    }
    const client = getTursoClient();
    if (!client) return;

    await initTursoRevisaoTable();
    await client.execute({
      sql: 'DELETE FROM itens_em_revisao WHERE id = ? OR view_key = ?',
      args: [id, id]
    });
  }

  // ============================================================================
  // PÁTIO E LOGÍSTICA (PERSISTÊNCIA TURSO DB - SYNC ENTRE CELULAR E COMPUTADOR)
  // ============================================================================

  let patioTablesInitialized = false;

  export async function initTursoPatioTables(): Promise<void> {
    if (patioTablesInitialized) return;
    const client = getTursoClient();
    if (!client) return;
    try {
      await client.execute(`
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
    `);
      await client.execute(`
      CREATE TABLE IF NOT EXISTS patio_veiculos (
        id TEXT PRIMARY KEY,
        placa TEXT,
        motorista TEXT,
        status TEXT,
        criado_em TEXT,
        atualizado_em TEXT,
        raw_data TEXT
      );
    `);
      await client.execute(`
      CREATE TABLE IF NOT EXISTS patio_checklists (
        id TEXT PRIMARY KEY,
        veiculo_id TEXT,
        acesso TEXT,
        status TEXT,
        criado_em TEXT,
        atualizado_em TEXT,
        raw_data TEXT
      );
    `);
      await client.execute(`
      CREATE TABLE IF NOT EXISTS patio_motoristas (
        id TEXT PRIMARY KEY,
        placa TEXT,
        motorista TEXT,
        atualizado_em TEXT,
        raw_data TEXT
      );
    `);
      patioTablesInitialized = true;
    } catch (err) {
      console.warn('[Turso] Erro ao inicializar tabelas do pátio:', err);
    }
  }

  export async function fetchPatioDocumentosFromTurso(): Promise<DocumentacaoEmbarque[]> {
    const client = getTursoClient();
    if (!client) return [];
    await initTursoPatioTables();
    try {
      const rs = await client.execute('SELECT raw_data FROM patio_documentacao ORDER BY atualizado_em DESC, id ASC');
      const docs: DocumentacaoEmbarque[] = [];
      for (const row of rs.rows) {
        if (row.raw_data) {
          try {
            const parsed = JSON.parse(String(row.raw_data));
            if (parsed && parsed.id) docs.push(parsed);
          } catch (_) { }
        }
      }
      if (docs.length > 0) return docs;
      return await fetchCollectionFromTurso<DocumentacaoEmbarque>('patio_documentacao');
    } catch (err) {
      console.warn('[Turso] Erro ao buscar documentos de embarque:', err);
      return await fetchCollectionFromTurso<DocumentacaoEmbarque>('patio_documentacao');
    }
  }

  export async function savePatioDocumentoToTurso(doc: DocumentacaoEmbarque): Promise<void> {
    const client = getTursoClient();
    if (!client || !doc || !doc.id) return;
    await initTursoPatioTables();
    const updatedAt = doc.atualizadoEm || new Date().toISOString();
    const photosCount = Array.isArray(doc.photos) ? doc.photos.length : 0;
    await client.execute({
      sql: `
      INSERT OR REPLACE INTO patio_documentacao (
        id, contract, reference, booking, vessel, destination, oic,
        container, truck, driver, status, date, criado_em, atualizado_em,
        photos_count, raw_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
      args: [
        doc.id,
        doc.contract || '',
        doc.reference || '',
        doc.booking || '',
        doc.vessel || '',
        doc.destination || '',
        doc.oic || '',
        doc.container || '',
        doc.truck || '',
        doc.driver || '',
        doc.status || 'finalizado',
        doc.date || '',
        doc.criadoEm || updatedAt,
        updatedAt,
        photosCount,
        JSON.stringify(doc)
      ]
    });
  }

  export async function deletePatioDocumentoFromTurso(id: string): Promise<void> {
    const client = getTursoClient();
    if (!client || !id) return;
    await initTursoPatioTables();
    await client.execute({
      sql: 'DELETE FROM patio_documentacao WHERE id = ?',
      args: [id]
    });
  }

  export async function batchSavePatioDocumentosToTurso(docs: DocumentacaoEmbarque[]): Promise<void> {
    const client = getTursoClient();
    if (!client || !docs || docs.length === 0) return;
    await initTursoPatioTables();
    const statements = docs
      .filter(doc => doc && doc.id)
      .map(doc => {
        const updatedAt = doc.atualizadoEm || new Date().toISOString();
        const photosCount = Array.isArray(doc.photos) ? doc.photos.length : 0;
        return {
          sql: `
          INSERT OR REPLACE INTO patio_documentacao (
            id, contract, reference, booking, vessel, destination, oic,
            container, truck, driver, status, date, criado_em, atualizado_em,
            photos_count, raw_data
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
          args: [
            doc.id,
            doc.contract || '',
            doc.reference || '',
            doc.booking || '',
            doc.vessel || '',
            doc.destination || '',
            doc.oic || '',
            doc.container || '',
            doc.truck || '',
            doc.driver || '',
            doc.status || 'finalizado',
            doc.date || '',
            doc.criadoEm || updatedAt,
            updatedAt,
            photosCount,
            JSON.stringify(doc)
          ]
        };
      });
    if (statements.length > 0) {
      await client.batch(statements);
    }
  }

  export async function fetchPatioVeiculosFromTurso(): Promise<VeiculoPatio[]> {
    const client = getTursoClient();
    if (!client) return [];
    await initTursoPatioTables();
    try {
      const rs = await client.execute('SELECT raw_data FROM patio_veiculos ORDER BY atualizado_em DESC, id ASC');
      const list: VeiculoPatio[] = [];
      for (const row of rs.rows) {
        if (row.raw_data) {
          try {
            const parsed = JSON.parse(String(row.raw_data));
            if (parsed && parsed.id) list.push(parsed);
          } catch (_) { }
        }
      }
      if (list.length > 0) return list;
      return await fetchCollectionFromTurso<VeiculoPatio>('patio_veiculos');
    } catch (err) {
      console.warn('[Turso] Erro ao buscar veículos do pátio:', err);
      return await fetchCollectionFromTurso<VeiculoPatio>('patio_veiculos');
    }
  }

  export async function savePatioVeiculoToTurso(veiculo: VeiculoPatio): Promise<void> {
    const client = getTursoClient();
    if (!client || !veiculo || !veiculo.id) return;
    await initTursoPatioTables();
    const updatedAt = (veiculo as any).atualizadoEm || veiculo.criadoEm || new Date().toISOString();
    await client.execute({
      sql: `
      INSERT OR REPLACE INTO patio_veiculos (
        id, placa, motorista, status, criado_em, atualizado_em, raw_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
      args: [
        veiculo.id,
        veiculo.placa || '',
        veiculo.motorista || '',
        veiculo.status || '',
        veiculo.criadoEm || updatedAt,
        updatedAt,
        JSON.stringify(veiculo)
      ]
    });
  }

  export async function deletePatioVeiculoFromTurso(id: string): Promise<void> {
    const client = getTursoClient();
    if (!client || !id) return;
    await initTursoPatioTables();
    await client.execute({
      sql: 'DELETE FROM patio_veiculos WHERE id = ?',
      args: [id]
    });
  }

  export async function fetchPatioChecklistsFromTurso(): Promise<RegistroChecklistAcesso[]> {
    const client = getTursoClient();
    if (!client) return [];
    await initTursoPatioTables();
    try {
      const rs = await client.execute('SELECT raw_data FROM patio_checklists ORDER BY atualizado_em DESC, id ASC');
      const list: RegistroChecklistAcesso[] = [];
      for (const row of rs.rows) {
        if (row.raw_data) {
          try {
            const parsed = JSON.parse(String(row.raw_data));
            if (parsed && parsed.id) list.push(parsed);
          } catch (_) { }
        }
      }
      if (list.length > 0) return list;
      return await fetchCollectionFromTurso<RegistroChecklistAcesso>('patio_checklists');
    } catch (err) {
      console.warn('[Turso] Erro ao buscar checklists do pátio:', err);
      return await fetchCollectionFromTurso<RegistroChecklistAcesso>('patio_checklists');
    }
  }

  export async function savePatioChecklistToTurso(checklist: RegistroChecklistAcesso): Promise<void> {
    const client = getTursoClient();
    if (!client || !checklist || !checklist.id) return;
    await initTursoPatioTables();
    const updatedAt = (checklist as any).atualizadoEm || checklist.criadoEm || new Date().toISOString();
    await client.execute({
      sql: `
      INSERT OR REPLACE INTO patio_checklists (
        id, veiculo_id, acesso, status, criado_em, atualizado_em, raw_data
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `,
      args: [
        checklist.id,
        checklist.veiculoId || '',
        checklist.acesso || '',
        checklist.bloqueanteReprovado ? 'REPROVADO' : 'APROVADO',
        (checklist as any).dataHora || checklist.data || updatedAt,
        updatedAt,
        JSON.stringify(checklist)
      ]
    });
  }

  export async function fetchPatioMotoristasFromTurso(): Promise<CadastroMotoristaHistorico[]> {
    const client = getTursoClient();
    if (!client) return [];
    await initTursoPatioTables();
    try {
      const rs = await client.execute('SELECT raw_data FROM patio_motoristas ORDER BY atualizado_em DESC, id ASC');
      const list: CadastroMotoristaHistorico[] = [];
      for (const row of rs.rows) {
        if (row.raw_data) {
          try {
            const parsed = JSON.parse(String(row.raw_data));
            if (parsed) list.push(parsed);
          } catch (_) { }
        }
      }
      if (list.length > 0) return list;
      return await fetchCollectionFromTurso<CadastroMotoristaHistorico>('patio_motoristas');
    } catch (err) {
      console.warn('[Turso] Erro ao buscar histórico de motoristas:', err);
      return await fetchCollectionFromTurso<CadastroMotoristaHistorico>('patio_motoristas');
    }
  }

  export async function savePatioMotoristaToTurso(motorista: CadastroMotoristaHistorico): Promise<void> {
    const client = getTursoClient();
    if (!client || !motorista) return;
    await initTursoPatioTables();
    const docId = (motorista.placa || `mot_${Date.now()}`).toUpperCase().replace(/[^A-Z0-9]/g, '_');
    const updatedAt = (motorista as any).atualizadoEm || motorista.ultimaVisita || new Date().toISOString();
    await client.execute({
      sql: `
      INSERT OR REPLACE INTO patio_motoristas (
        id, placa, motorista, atualizado_em, raw_data
      ) VALUES (?, ?, ?, ?, ?)
    `,
      args: [
        docId,
        motorista.placa || '',
        motorista.motorista || '',
        updatedAt,
        JSON.stringify(motorista)
      ]
    });
  }

  // --- RDV (RELATÓRIO DE VIAGEM) - PERSISTÊNCIA TURSO DB ---

  export async function initTursoRdvTables(): Promise<void> {
    const client = getTursoClient();
    if (!client) return;

    try {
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
          )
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
          )
        `,
          args: []
        },
        {
          sql: `
          CREATE TABLE IF NOT EXISTS rdv_sugestoes (
            id TEXT PRIMARY KEY,
            author TEXT,
            title TEXT,
            description TEXT,
            status TEXT,
            created_at TEXT,
            raw_data TEXT
          )
        `,
          args: []
        },
        {
          sql: `
          CREATE TABLE IF NOT EXISTS rdv_colaboradores_pix (
            collaborator_id TEXT PRIMARY KEY,
            pix_type TEXT,
            pix_key TEXT,
            updated_at TEXT,
            updated_by TEXT
          )
        `,
          args: []
        }
      ]);
    } catch (err) {
      console.warn('[Turso] Erro ao inicializar tabelas do módulo RDV:', err);
    }
  }

  export async function fetchRdvsFromTurso(): Promise<RdvRecord[]> {
    const client = getTursoClient();
    if (!client) return [];
    await initTursoRdvTables();

    try {
      const rs = await client.execute('SELECT * FROM rdv_records ORDER BY COALESCE(date, created_at) DESC, created_at DESC, id DESC');
      const list: RdvRecord[] = [];

      for (const row of rs.rows) {
        let baseRecord: any = {};
        if (row.raw_data) {
          try {
            const parsed = JSON.parse(String(row.raw_data));
            if (parsed && typeof parsed === 'object') {
              baseRecord = parsed;
            }
          } catch (_) { }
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

        list.push({
          ...baseRecord,
          id: String(row.id || baseRecord.id),
          numRdv: String(row.num_rdv || baseRecord.numRdv || ''),
          date: cleanDate,
          collaboratorId: String(row.collaborator_id || baseRecord.collaboratorId || ''),
          collaboratorName: String(row.collaborator_name || baseRecord.collaboratorName || ''),
          collaboratorRole: String(row.collaborator_role || baseRecord.collaboratorRole || ''),
          collaboratorDepartment: String(row.collaborator_department || baseRecord.collaboratorDepartment || ''),
          destination: String(row.destination || baseRecord.destination || ''),
          distanceKm: Number(row.distance_km ?? baseRecord.distanceKm ?? 0),
          vehicle: String(row.vehicle || baseRecord.vehicle || 'Carro'),
          vehicleType: (row.vehicle_type || baseRecord.vehicleType || 'Carro') as any,
          vehicleOwnership: (baseRecord.vehicleOwnership || 'PROPRIO') as any,
          reason: String(row.reason || baseRecord.reason || ''),
          notes: String(row.notes ?? baseRecord.notes ?? ''),
          pixType: (row.pix_type || baseRecord.pixType || 'CPF') as any,
          pixKey: String(row.pix_key ?? baseRecord.pixKey ?? ''),
          paymentStatus: (row.payment_status || baseRecord.paymentStatus || 'PENDING_PAYMENT') as any,
          createdAt: String(row.created_at || baseRecord.createdAt || ''),
          createdBy: String(row.created_by || baseRecord.createdBy || ''),
          criadoPorUsuarioId: String(row.criado_por_usuario_id || baseRecord.criadoPorUsuarioId || ''),
          createdByUserId: String(row.created_by_user_id || baseRecord.createdByUserId || ''),
          updatedAt: row.updated_at ? String(row.updated_at) : baseRecord.updatedAt,
          updatedBy: row.updated_by ? String(row.updated_by) : baseRecord.updatedBy,
          paidAt: row.paid_at ? String(row.paid_at) : baseRecord.paidAt,
          paidBy: row.paid_by ? String(row.paid_by) : baseRecord.paidBy
        });
      }

      return list;
    } catch (err) {
      console.warn('[Turso] Erro ao buscar RDVs na nuvem:', err);
      throw err;
    }
  }

  export async function saveRdvToTurso(
    record: RdvRecord,
    currentUser?: any
  ): Promise<{ success: boolean; error?: string }> {
    const client = getTursoClient();
    if (!client) {
      return { success: false, error: 'Cliente Turso não inicializado.' };
    }
    await initTursoRdvTables();

    // Verificação de autorização no salvamento (Administrador / Manutenção / Controladoria vs Usuário comum)
    if (currentUser) {
      const role = String(currentUser.role || '').toLowerCase().trim();
      const username = String(currentUser.username || '').toLowerCase().trim();
      const email = String(currentUser.email || '').toLowerCase().trim();
      const canManage = Boolean(
        role === 'admin' ||
        role === 'administrador' ||
        role === 'manutencao' ||
        role === 'control' ||
        role === 'controladoria' ||
        currentUser.isMaster === true ||
        username === 'willianjcr' ||
        email.includes('wilian') ||
        email.includes('capri') ||
        currentUser.permissions?.rdv?.includes('manage') ||
        currentUser.permissions?.rdv?.includes('create') ||
        currentUser.permissions?.rdv?.includes('edit') ||
        currentUser.permissions?.rdv?.includes('validate') ||
        currentUser.permissions?.rdv?.includes('view') ||
        currentUser.allowedModules?.includes('rdv')
      );

      if (!canManage) {
        const userColabId = currentUser.collaboratorId;
        if (!userColabId || record.collaboratorId !== userColabId) {
          return { success: false, error: 'Acesso negado: Somente administradores ou gestores autorizados podem registrar RDV em nome de outros colaboradores ou sem vínculo ativo.' };
        }
      }
    }

    const id = record.id || `rdv_${Date.now()}`;
    const nowIso = new Date().toISOString();
    const updatedAt = record.updatedAt || nowIso;
    const createdAt = record.createdAt || nowIso;
    const rawData = JSON.stringify({ ...record, id, createdAt, updatedAt });

    try {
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
          id,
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
          record.criadoPorUsuarioId || record.createdByUserId || '',
          record.createdByUserId || record.criadoPorUsuarioId || '',
          updatedAt,
          record.updatedBy || '',
          record.paidAt || '',
          record.paidBy || '',
          rawData
        ]
      });
      return { success: true };
    } catch (err: any) {
      console.warn('[Turso] Erro ao gravar RDV no banco:', err);
      return { success: false, error: err?.message || 'Falha ao salvar RDV no Turso.' };
    }
  }

  export async function deleteRdvFromTurso(id: string, currentUser?: any): Promise<{ success: boolean; error?: string }> {
    const client = getTursoClient();
    if (!client) {
      return { success: false, error: 'Cliente Turso não inicializado.' };
    }
    await initTursoRdvTables();
    try {
      await client.execute({
        sql: 'DELETE FROM rdv_records WHERE id = ?',
        args: [id]
      });
      return { success: true };
    } catch (err: any) {
      console.warn('[Turso] Erro ao excluir RDV no banco:', err);
      return { success: false, error: err?.message || 'Falha ao excluir RDV no Turso.' };
    }
  }

  export async function updateCollaboratorPixInTurso(
    collaboratorId: string,
    pixType: string,
    pixKey: string,
    currentUser?: any
  ): Promise<{ success: boolean; error?: string }> {
    const client = getTursoClient();
    if (!client || !collaboratorId) {
      return { success: false, error: 'Identificador do colaborador não fornecido ou cliente Turso indisponível.' };
    }
    await initTursoRdvTables();
    const nowIso = new Date().toISOString();
    const userStr = currentUser?.username || currentUser?.email || 'Sistema';

    try {
      await client.execute({
        sql: `
        INSERT OR REPLACE INTO rdv_colaboradores_pix (
          collaborator_id, pix_type, pix_key, updated_at, updated_by
        ) VALUES (?, ?, ?, ?, ?)
      `,
        args: [collaboratorId, pixType || '', pixKey || '', nowIso, userStr]
      });
      return { success: true };
    } catch (err: any) {
      console.warn('[Turso] Erro ao atualizar PIX do colaborador:', err);
      return { success: false, error: err?.message || 'Falha ao atualizar PIX no Turso.' };
    }
  }

  export async function fetchRdvLogsFromTurso(): Promise<RdvLogItem[]> {
    const client = getTursoClient();
    if (!client) return [];
    await initTursoRdvTables();
    try {
      const rs = await client.execute('SELECT * FROM rdv_logs ORDER BY timestamp DESC LIMIT 500');
      const list: RdvLogItem[] = [];
      for (const row of rs.rows) {
        if (row.raw_data) {
          try {
            const parsed = JSON.parse(String(row.raw_data));
            if (parsed && parsed.id) {
              list.push(parsed);
              continue;
            }
          } catch (_) { }
        }
        list.push({
          id: String(row.id),
          timestamp: String(row.timestamp || ''),
          user: String(row.user || ''),
          action: String(row.action || ''),
          description: String(row.description || ''),
          rdvId: row.rdv_id ? String(row.rdv_id) : undefined,
          numRdv: row.num_rdv ? String(row.num_rdv) : undefined
        });
      }
      return list;
    } catch (err) {
      console.warn('[Turso] Erro ao buscar logs de RDV:', err);
      return [];
    }
  }

  export async function saveRdvLogToTurso(log: RdvLogItem): Promise<void> {
    const client = getTursoClient();
    if (!client || !log) return;
    await initTursoRdvTables();
    try {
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
    } catch (err) {
      console.warn('[Turso] Erro ao salvar log de RDV:', err);
    }
  }

  export async function fetchRdvSugestoesFromTurso(): Promise<RdvSugestaoItem[]> {
    const client = getTursoClient();
    if (!client) return [];
    await initTursoRdvTables();
    try {
      const rs = await client.execute('SELECT * FROM rdv_sugestoes ORDER BY created_at DESC');
      const list: RdvSugestaoItem[] = [];
      for (const row of rs.rows) {
        if (row.raw_data) {
          try {
            const parsed = JSON.parse(String(row.raw_data));
            if (parsed && parsed.id) {
              list.push(parsed);
              continue;
            }
          } catch (_) { }
        }
        list.push({
          id: String(row.id),
          author: String(row.author || row.collaborator_name || 'Anônimo'),
          title: String(row.title || 'Sugestão'),
          description: String(row.description || row.text || ''),
          status: (row.status || 'Pendente') as any,
          createdAt: String(row.created_at || '')
        });
      }
      return list;
    } catch (err) {
      console.warn('[Turso] Erro ao buscar sugestões de RDV:', err);
      return [];
    }
  }

  export async function saveRdvSugestaoToTurso(sugestao: RdvSugestaoItem): Promise<void> {
    const client = getTursoClient();
    if (!client || !sugestao) return;
    await initTursoRdvTables();
    try {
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
    } catch (err) {
      console.warn('[Turso] Erro ao salvar sugestão de RDV:', err);
    }
  }

  export async function deleteRdvSugestaoFromTurso(id: string): Promise<void> {
    const client = getTursoClient();
    if (!client || !id) return;
    await initTursoRdvTables();
    try {
      await client.execute({
        sql: 'DELETE FROM rdv_sugestoes WHERE id = ?',
        args: [id]
      });
    } catch (err) {
      console.warn('[Turso] Erro ao excluir sugestão de RDV:', err);
    }
  }



