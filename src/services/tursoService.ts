import { createClient } from '@libsql/client/web';
import { ProductionEntry } from '../types';
import {
  DocumentacaoEmbarque,
  VeiculoPatio,
  RegistroChecklistAcesso,
  CadastroMotoristaHistorico
} from '../components/patioLogistica/types';

const metaEnv = (import.meta as any).env || {};
const RAW_TURSO_URL = metaEnv.VITE_TURSO_DATABASE_URL || 'https://capri-nexus-db-wilianjcr.aws-us-east-1.turso.io';
const TURSO_URL = String(RAW_TURSO_URL).replace('libsql://', 'https://');
const TURSO_TOKEN = metaEnv.VITE_TURSO_AUTH_TOKEN || 'eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9.eyJhIjoicnciLCJpYXQiOjE3OTA1OTg2NDUsImlkIjoiMDFhMGU3ZmQtM2IwMS03ZTAyLTk5YzQtZmUxZmU5M2FjNmE4Iiwia2lkIjoiOEJCeTk2QkpSUll1bjVtbFY2V0NWNGwydFlsV0xWTDJJNjBweng3SkdoZyIsInJpZCI6IjI4YzJiMmVjLTJkY2MtNDIzNy1hYjAzLTg1NGRjZjdmNjgxNyJ9.dAZSe7nsqnHog2iMV9d-XfHFSO0AtsbicmwXjZbFGIYUN-L_f9BcWeA_N46IhKMvzzDJWlwJ21penMtrAQgJBQ';

let tursoClient: ReturnType<typeof createClient> | null = null;

export function getTursoClient() {
  if (!tursoClient && TURSO_URL && TURSO_TOKEN) {
    try {
      tursoClient = createClient({
        url: TURSO_URL,
        authToken: TURSO_TOKEN
      });
    } catch (e) {
      console.warn('Erro ao inicializar cliente Turso:', e);
    }
  }
  return tursoClient;
}

export function isTursoConfigured(): boolean {
  return Boolean(TURSO_URL && TURSO_TOKEN);
}

export async function fetchProductionEntriesFromTurso(): Promise<ProductionEntry[]> {
  const client = getTursoClient();
  if (!client) return [];

  const rs = await client.execute({
    sql: 'SELECT * FROM boletim_producao ORDER BY data DESC, id ASC',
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
        } catch {}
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
        } catch {}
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
        } catch (_) {}
      }
    }
    return docs;
  } catch (err) {
    console.warn('[Turso] Erro ao buscar documentos de embarque:', err);
    return [];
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
        } catch (_) {}
      }
    }
    return list;
  } catch (err) {
    console.warn('[Turso] Erro ao buscar veículos do pátio:', err);
    return [];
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
        } catch (_) {}
      }
    }
    return list;
  } catch (err) {
    console.warn('[Turso] Erro ao buscar checklists do pátio:', err);
    return [];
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
        } catch (_) {}
      }
    }
    return list;
  } catch (err) {
    console.warn('[Turso] Erro ao buscar histórico de motoristas:', err);
    return [];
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


