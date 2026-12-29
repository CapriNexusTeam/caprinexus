// api/compras-workflow.ts
// Vercel Serverless Function — Persistência Turso para RQ, COT e PC com máquina de estados (15 status)

import {
  authenticateAndLoadUser,
  getSharedTursoClient
} from './_lib/authMiddleware.js';

export const config = {
  maxDuration: 20
};

export const COMPRAS_WORKFLOW_STATUS_LIST = [
  'RAS',
  'DEV',
  'AOR',
  'ACI',
  'EMC',
  'ADF',
  'APC',
  'PED',
  'AEN',
  'EPA',
  'RCF',
  'PRG',
  'REC',
  'CON',
  'REP/CAN'
] as const;

let workflowSchemaReadyPromise: Promise<void> | null = null;

async function ensureComprasWorkflowSchema(client: any): Promise<void> {
  if (workflowSchemaReadyPromise) return workflowSchemaReadyPromise;
  workflowSchemaReadyPromise = (async () => {
    const ddl = [
      `CREATE TABLE IF NOT EXISTS suprimentos_requisicoes (
        id TEXT PRIMARY KEY,
        numero TEXT NOT NULL UNIQUE,
        codigo_externo TEXT DEFAULT '',
        solicitante_id TEXT DEFAULT '',
        solicitante_nome TEXT NOT NULL,
        solicitante_username TEXT DEFAULT '',
        departamento_id TEXT DEFAULT '',
        departamento TEXT NOT NULL,
        centro_custo TEXT NOT NULL,
        codigo_cc TEXT DEFAULT '',
        aprovador_nome TEXT DEFAULT '',
        aprovador_username TEXT DEFAULT '',
        urgencia TEXT NOT NULL DEFAULT 'NORMAL',
        motivo_urgencia TEXT DEFAULT '',
        justificativa TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'RAS',
        itens_json TEXT NOT NULL DEFAULT '[]',
        valor_total_estimado REAL NOT NULL DEFAULT 0,
        exige_pre_aprovacao INTEGER NOT NULL DEFAULT 0,
        historico_json TEXT NOT NULL DEFAULT '[]',
        criado_em TEXT NOT NULL,
        atualizado_em TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS suprimentos_cotacoes (
        id TEXT PRIMARY KEY,
        numero TEXT NOT NULL UNIQUE,
        rq_id TEXT NOT NULL,
        rq_numero TEXT NOT NULL,
        rq_ids_json TEXT DEFAULT '[]',
        rq_numeros_json TEXT DEFAULT '[]',
        unificada_ciclo INTEGER NOT NULL DEFAULT 0,
        codigo_externo TEXT DEFAULT '',
        departamento TEXT NOT NULL,
        centro_custo TEXT NOT NULL,
        solicitante_nome TEXT NOT NULL,
        propostas_json TEXT NOT NULL DEFAULT '[]',
        valor_total_cotado REAL NOT NULL DEFAULT 0,
        fornecedor_vencedor_nome TEXT DEFAULT '',
        justificativa_excecao TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'EMC',
        comentario_aprovacao TEXT DEFAULT '',
        criado_em TEXT NOT NULL,
        atualizado_em TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS suprimentos_pedidos (
        id TEXT PRIMARY KEY,
        numero TEXT NOT NULL UNIQUE,
        cot_id TEXT NOT NULL,
        cot_numero TEXT DEFAULT '',
        rq_id TEXT NOT NULL,
        rq_numero TEXT DEFAULT '',
        codigo_externo TEXT DEFAULT '',
        fornecedor_nome TEXT NOT NULL,
        fornecedor_email TEXT DEFAULT '',
        valor_total REAL NOT NULL DEFAULT 0,
        data_prevista_entrega TEXT DEFAULT '',
        observacoes TEXT DEFAULT '',
        itens_json TEXT DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'PED',
        criado_em TEXT NOT NULL,
        atualizado_em TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS suprimentos_recebimentos (
        id TEXT PRIMARY KEY,
        pc_id TEXT NOT NULL,
        pc_numero TEXT NOT NULL,
        fornecedor_nome TEXT NOT NULL,
        nf_numero TEXT NOT NULL,
        nf_valor REAL NOT NULL DEFAULT 0,
        volumes INTEGER NOT NULL DEFAULT 1,
        foto_evidencia TEXT DEFAULT '',
        foto_nome TEXT DEFAULT '',
        observacao_portaria TEXT DEFAULT '',
        itens_conferidos_json TEXT DEFAULT '[]',
        divergencia_detectada INTEGER NOT NULL DEFAULT 0,
        dentro_tolerancia INTEGER NOT NULL DEFAULT 1,
        motivo_divergencia TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'AGUARDANDO_CONFERENCIA',
        historico_json TEXT DEFAULT '[]',
        registrado_por TEXT NOT NULL,
        registrado_em TEXT NOT NULL,
        conferido_por TEXT DEFAULT '',
        conferido_em TEXT DEFAULT '',
        entregue_fiscal_por TEXT DEFAULT '',
        entregue_fiscal_em TEXT DEFAULT '',
        atualizado_em TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS suprimentos_aceites_servico (
        id TEXT PRIMARY KEY,
        pc_id TEXT NOT NULL,
        pc_numero TEXT NOT NULL,
        fornecedor_nome TEXT NOT NULL,
        tipo_execucao TEXT NOT NULL DEFAULT 'TOTAL',
        nota INTEGER NOT NULL DEFAULT 5,
        comentario TEXT DEFAULT '',
        evidencia_data TEXT DEFAULT '',
        evidencia_nome TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'CON',
        historico_json TEXT DEFAULT '[]',
        registrado_por TEXT NOT NULL,
        registrado_em TEXT NOT NULL,
        atualizado_em TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS suprimentos_estoque_saldos (
        id TEXT PRIMARY KEY,
        material_id TEXT NOT NULL,
        codigo_material TEXT NOT NULL,
        descricao_material TEXT NOT NULL,
        unidade TEXT NOT NULL DEFAULT 'UN',
        local_estoque TEXT NOT NULL,
        saldo_fisico REAL NOT NULL DEFAULT 0,
        saldo_reservado REAL NOT NULL DEFAULT 0,
        custo_medio REAL NOT NULL DEFAULT 0,
        estoque_minimo REAL NOT NULL DEFAULT 0,
        critico INTEGER NOT NULL DEFAULT 0,
        atualizado_em TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS suprimentos_movimentacoes (
        id TEXT PRIMARY KEY,
        material_id TEXT NOT NULL,
        codigo_material TEXT NOT NULL,
        local_estoque TEXT NOT NULL,
        tipo TEXT NOT NULL,
        quantidade REAL NOT NULL DEFAULT 0,
        custo_unitario REAL DEFAULT 0,
        centro_custo TEXT DEFAULT '',
        documento_ref TEXT NOT NULL,
        observacao TEXT DEFAULT '',
        usuario_nome TEXT NOT NULL,
        criado_em TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS suprimentos_requisicoes_material (
        id TEXT PRIMARY KEY,
        numero TEXT NOT NULL UNIQUE,
        rq_id TEXT DEFAULT '',
        local_estoque TEXT NOT NULL,
        solicitante_nome TEXT NOT NULL,
        departamento TEXT NOT NULL,
        centro_custo TEXT DEFAULT '',
        itens_json TEXT NOT NULL DEFAULT '[]',
        exige_aprovacao INTEGER NOT NULL DEFAULT 0,
        aprovado_por TEXT DEFAULT '',
        aprovado_em TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'ABERTA',
        criado_em TEXT NOT NULL,
        atualizado_em TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS suprimentos_precos_historico (
        id TEXT PRIMARY KEY,
        codigo_material TEXT NOT NULL,
        descricao_material TEXT NOT NULL,
        unidade_base TEXT DEFAULT 'UN',
        fornecedor_nome TEXT NOT NULL,
        valor_unitario REAL NOT NULL DEFAULT 0,
        quantidade REAL DEFAULT 1,
        custo_total REAL DEFAULT 0,
        pc_numero TEXT DEFAULT '',
        documento_ref TEXT NOT NULL,
        registrado_em TEXT NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS suprimentos_contratos (
        id TEXT PRIMARY KEY,
        numero TEXT NOT NULL UNIQUE,
        fornecedor_nome TEXT NOT NULL,
        objeto TEXT NOT NULL,
        valor_mensal REAL NOT NULL DEFAULT 0,
        data_inicio TEXT NOT NULL,
        data_fim TEXT NOT NULL,
        indice_reajuste TEXT DEFAULT 'IGP-M / IPCA',
        responsavel TEXT NOT NULL,
        departamento TEXT NOT NULL,
        centro_custo TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'ATIVO',
        conferencias_json TEXT DEFAULT '[]',
        criado_em TEXT NOT NULL,
        atualizado_em TEXT NOT NULL
      )`
    ];

    for (const sql of ddl) {
      await client.execute({ sql, args: [] });
    }
    const alterPrecos = [
      `ALTER TABLE suprimentos_precos_historico ADD COLUMN unidade_base TEXT DEFAULT 'UN'`,
      `ALTER TABLE suprimentos_precos_historico ADD COLUMN quantidade REAL DEFAULT 1`,
      `ALTER TABLE suprimentos_precos_historico ADD COLUMN custo_total REAL DEFAULT 0`,
      `ALTER TABLE suprimentos_precos_historico ADD COLUMN pc_numero TEXT DEFAULT ''`
    ];
    for (const sql of alterPrecos) {
      await client.execute({ sql, args: [] }).catch(() => null);
    }
  })().catch(err => {
    workflowSchemaReadyPromise = null;
    throw err;
  });
  return workflowSchemaReadyPromise;
}

function canAccessComprasWorkflow(user: any): boolean {
  if (!user) return false;
  if (user.isAdmin || user.isMaster) return true;
  const role = String(user.role || '').toLowerCase().trim();
  if (['admin', 'administrador', 'master', 'control', 'controladoria'].includes(role)) return true;
  const allowed = Array.isArray(user.allowedModules) ? user.allowedModules : [];
  if (allowed.includes('compras_suprimentos')) return true;
  const perms = user.permissions?.compras_suprimentos;
  return Array.isArray(perms) && perms.length > 0;
}

function isValidStatus(status: string): boolean {
  return (COMPRAS_WORKFLOW_STATUS_LIST as readonly string[]).includes(status);
}

async function generateNextDocNumero(client: any, table: string, prefix: string): Promise<string> {
  const year = new Date().getFullYear();
  const res = await client.execute({
    sql: `SELECT numero FROM ${table} WHERE numero LIKE ?`,
    args: [`${prefix}-${year}-%`]
  });
  let maxSeq = 0;
  for (const row of res?.rows || []) {
    const m = String(row.numero || '').match(/-(\d+)$/);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `${prefix}-${year}-${String(maxSeq + 1).padStart(4, '0')}`;
}

export default async function handler(req: any, res: any) {
  const client = getSharedTursoClient();
  if (!client) {
    return res.status(500).json({ error: 'Configuração do banco de dados Turso ausente ou inválida.' });
  }

  try {
    const parsedBody =
      req.method === 'POST' || req.method === 'PUT'
        ? typeof req.body === 'string'
          ? JSON.parse(req.body || '{}')
          : req.body || {}
        : {};

    const authedUser = await authenticateAndLoadUser(req, client, parsedBody);
    if (!authedUser) {
      return res.status(401).json({ error: 'Sessão não autenticada ou usuário inativo. Faça login novamente.' });
    }
    if (!canAccessComprasWorkflow(authedUser)) {
      return res.status(403).json({ error: 'Sem permissão para acessar o fluxo de Compras e Suprimentos.' });
    }

    await ensureComprasWorkflowSchema(client);

    if (req.method === 'GET') {
      const [rqs, cots, pcs, recs, aceites, saldosRes, movsRes, rmsRes, precosRes, contratosRes] = await Promise.all([
        client.execute({ sql: `SELECT * FROM suprimentos_requisicoes ORDER BY criado_em DESC`, args: [] }),
        client.execute({ sql: `SELECT * FROM suprimentos_cotacoes ORDER BY criado_em DESC`, args: [] }),
        client.execute({ sql: `SELECT * FROM suprimentos_pedidos ORDER BY criado_em DESC`, args: [] }),
        client.execute({ sql: `SELECT * FROM suprimentos_recebimentos ORDER BY registrado_em DESC`, args: [] }),
        client.execute({ sql: `SELECT * FROM suprimentos_aceites_servico ORDER BY registrado_em DESC`, args: [] }),
        client.execute({ sql: `SELECT * FROM suprimentos_estoque_saldos ORDER BY local_estoque, codigo_material`, args: [] }),
        client.execute({ sql: `SELECT * FROM suprimentos_movimentacoes ORDER BY criado_em DESC LIMIT 200`, args: [] }),
        client.execute({ sql: `SELECT * FROM suprimentos_requisicoes_material ORDER BY criado_em DESC`, args: [] }),
        client.execute({ sql: `SELECT * FROM suprimentos_precos_historico ORDER BY registrado_em DESC LIMIT 200`, args: [] }),
        client.execute({ sql: `SELECT * FROM suprimentos_contratos ORDER BY data_fim ASC`, args: [] })
      ]);

      const requisicoes = (rqs.rows || []).map((r: any) => ({
        id: r.id,
        numero: r.numero,
        codigoExterno: r.codigo_externo || undefined,
        solicitanteId: r.solicitante_id,
        solicitanteNome: r.solicitante_nome,
        solicitanteUsername: r.solicitante_username,
        departamentoId: r.departamento_id || undefined,
        departamento: r.departamento,
        centroCusto: r.centro_custo,
        codigoCC: r.codigo_cc || undefined,
        aprovadorNome: r.aprovador_nome || undefined,
        aprovadorUsername: r.aprovador_username || undefined,
        urgencia: r.urgencia,
        motivoUrgencia: r.motivo_urgencia || undefined,
        justificativa: r.justificativa,
        status: r.status,
        itens: JSON.parse(String(r.itens_json || '[]')),
        valorTotalEstimado: Number(r.valor_total_estimado || 0),
        exigePreAprovacao: Boolean(r.exige_pre_aprovacao),
        historicoAprovacoes: JSON.parse(String(r.historico_json || '[]')),
        criadoEm: r.criado_em,
        atualizadoEm: r.atualizado_em
      }));

      const cotacoes = (cots.rows || []).map((c: any) => ({
        id: c.id,
        numero: c.numero,
        rqId: c.rq_id,
        rqNumero: c.rq_numero,
        rqIds: c.rq_ids_json ? JSON.parse(String(c.rq_ids_json)) : undefined,
        rqNumeros: c.rq_numeros_json ? JSON.parse(String(c.rq_numeros_json)) : undefined,
        unificadaCiclo: Boolean(c.unificada_ciclo),
        codigoExterno: c.codigo_externo || undefined,
        departamento: c.departamento,
        centroCusto: c.centro_custo,
        solicitanteNome: c.solicitante_nome,
        propostas: JSON.parse(String(c.propostas_json || '[]')),
        valorTotalCotado: Number(c.valor_total_cotado || 0),
        fornecedorVencedorNome: c.fornecedor_vencedor_nome,
        justificativaExcecao: c.justificativa_excecao || undefined,
        status: c.status,
        comentarioAprovacao: c.comentario_aprovacao || undefined,
        criadoEm: c.criado_em,
        atualizadoEm: c.atualizado_em
      }));

      const pedidos = (pcs.rows || []).map((p: any) => ({
        id: p.id,
        numero: p.numero,
        cotId: p.cot_id,
        cotNumero: p.cot_numero || undefined,
        rqId: p.rq_id,
        rqNumero: p.rq_numero || undefined,
        codigoExterno: p.codigo_externo || undefined,
        fornecedorNome: p.fornecedor_nome,
        fornecedorEmail: p.fornecedor_email || undefined,
        valorTotal: Number(p.valor_total || 0),
        dataPrevistaEntrega: p.data_prevista_entrega || undefined,
        observacoes: p.observacoes || undefined,
        itens: p.itens_json ? JSON.parse(String(p.itens_json)) : undefined,
        status: p.status,
        criadoEm: p.criado_em,
        atualizadoEm: p.atualizado_em
      }));

      const recebimentos = (recs.rows || []).map((rec: any) => ({
        id: rec.id,
        pcId: rec.pc_id,
        pcNumero: rec.pc_numero,
        fornecedorNome: rec.fornecedor_nome,
        nfNumero: rec.nf_numero,
        nfValor: Number(rec.nf_valor || 0),
        volumes: Number(rec.volumes || 1),
        fotoEvidenciaDataUrl: rec.foto_evidencia || undefined,
        fotoNome: rec.foto_nome || undefined,
        observacaoPortaria: rec.observacao_portaria || undefined,
        itensConferidos: rec.itens_conferidos_json ? JSON.parse(String(rec.itens_conferidos_json)) : [],
        divergenciaDetectada: Boolean(rec.divergencia_detectada),
        dentroToleranciaPar16: Boolean(rec.dentro_tolerancia),
        motivoDivergencia: rec.motivo_divergencia || undefined,
        status: rec.status,
        historico: rec.historico_json ? JSON.parse(String(rec.historico_json)) : [],
        registradoPor: rec.registrado_por,
        registradoEm: rec.registrado_em,
        conferidoPor: rec.conferido_por || undefined,
        conferidoEm: rec.conferido_em || undefined,
        entregueFiscalPor: rec.entregue_fiscal_por || undefined,
        entregueFiscalEm: rec.entregue_fiscal_em || undefined,
        atualizadoEm: rec.atualizado_em
      }));

      const aceitesServico = (aceites.rows || []).map((a: any) => ({
        id: a.id,
        pcId: a.pc_id,
        pcNumero: a.pc_numero,
        fornecedorNome: a.fornecedor_nome,
        tipoExecucao: a.tipo_execucao,
        nota: Number(a.nota || 5),
        comentario: a.comentario || '',
        evidenciaDataUrl: a.evidencia_data || undefined,
        evidenciaNome: a.evidencia_nome || undefined,
        status: a.status,
        historico: a.historico_json ? JSON.parse(String(a.historico_json)) : [],
        registradoPor: a.registrado_por,
        registradoEm: a.registrado_em,
        atualizadoEm: a.atualizado_em
      }));

      const saldos = (saldosRes.rows || []).map((s: any) => ({
        id: s.id,
        materialId: s.material_id,
        codigoMaterial: s.codigo_material,
        descricaoMaterial: s.descricao_material,
        unidade: s.unidade || 'UN',
        local: s.local_estoque,
        saldoFisico: Number(s.saldo_fisico || 0),
        saldoReservado: Number(s.saldo_reservado || 0),
        custoMedio: Number(s.custo_medio || 0),
        estoqueMinimo: Number(s.estoque_minimo || 0),
        critico: Boolean(s.critico),
        atualizadoEm: s.atualizado_em
      }));

      const movimentacoes = (movsRes.rows || []).map((m: any) => ({
        id: m.id,
        materialId: m.material_id,
        codigoMaterial: m.codigo_material,
        localEstoque: m.local_estoque,
        tipo: m.tipo,
        quantidade: Number(m.quantidade || 0),
        custoUnitario: Number(m.custo_unitario || 0),
        centroCusto: m.centro_custo || undefined,
        documentoRef: m.documento_ref,
        observacao: m.observacao || undefined,
        usuarioNome: m.usuario_nome,
        criadoEm: m.criado_em
      }));

      const requisicoesMaterial = (rmsRes.rows || []).map((rm: any) => ({
        id: rm.id,
        numero: rm.numero,
        rqId: rm.rq_id || undefined,
        localEstoque: rm.local_estoque,
        solicitanteNome: rm.solicitante_nome,
        departamento: rm.departamento,
        centroCusto: rm.centro_custo || undefined,
        itens: rm.itens_json ? JSON.parse(String(rm.itens_json)) : [],
        exigeAprovacao: Boolean(rm.exige_aprovacao),
        aprovadoPor: rm.aprovado_por || undefined,
        aprovadoEm: rm.aprovado_em || undefined,
        status: rm.status,
        criadoEm: rm.criado_em,
        atualizadoEm: rm.atualizado_em
      }));

      const historicoPrecos = (precosRes.rows || []).map((p: any) => ({
        id: p.id,
        codigoMaterial: p.codigo_material,
        descricaoMaterial: p.descricao_material,
        unidadeBase: p.unidade_base || 'UN',
        fornecedorNome: p.fornecedor_nome,
        valorUnitario: Number(p.valor_unitario || 0),
        quantidade: Number(p.quantidade || 1),
        custoTotal: Number(p.custo_total || p.valor_unitario || 0),
        pcNumero: p.pc_numero || p.documento_ref,
        documentoRef: p.documento_ref,
        registradoEm: p.registrado_em
      }));

      const contratos = (contratosRes.rows || []).map((c: any) => ({
        id: c.id,
        numero: c.numero,
        fornecedorNome: c.fornecedor_nome,
        objeto: c.objeto,
        valorMensal: Number(c.valor_mensal || 0),
        dataInicio: c.data_inicio,
        dataFim: c.data_fim,
        indiceReajuste: c.indice_reajuste || 'IGP-M / IPCA',
        responsavel: c.responsavel,
        departamento: c.departamento,
        centroCusto: c.centro_custo || '',
        status: c.status || 'ATIVO',
        conferenciasMensais: c.conferencias_json ? JSON.parse(String(c.conferencias_json)) : [],
        criadoEm: c.criado_em,
        atualizadoEm: c.atualizado_em
      }));

      return res.status(200).json({
        success: true,
        requisicoes,
        cotacoes,
        pedidos,
        recebimentos,
        aceitesServico,
        saldos,
        movimentacoes,
        requisicoesMaterial,
        historicoPrecos,
        contratos
      });
    }

    if (req.method === 'POST') {
      const { action, payload } = parsedBody || {};
      if (!action || !payload) {
        return res.status(400).json({ error: 'Parâmetros action e payload são obrigatórios.' });
      }
      const now = new Date().toISOString();

      if (action === 'create_rq') {
        const id = String(payload.id || `rq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
        const numero = String(payload.numero || '').trim() || await generateNextDocNumero(client, 'suprimentos_requisicoes', 'RQ');
        const status = isValidStatus(String(payload.status || '')) ? String(payload.status) : 'RAS';

        await client.execute({
          sql: `INSERT INTO suprimentos_requisicoes (
            id, numero, codigo_externo, solicitante_id, solicitante_nome, solicitante_username,
            departamento_id, departamento, centro_custo, codigo_cc, aprovador_nome, aprovador_username,
            urgencia, motivo_urgencia, justificativa, status, itens_json, valor_total_estimado,
            exige_pre_aprovacao, historico_json, criado_em, atualizado_em
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            id,
            numero,
            String(payload.codigoExterno || ''),
            String(payload.solicitanteId || authedUser.id || ''),
            String(payload.solicitanteNome || authedUser.name || authedUser.username || ''),
            String(payload.solicitanteUsername || authedUser.username || ''),
            String(payload.departamentoId || ''),
            String(payload.departamento || ''),
            String(payload.centroCusto || ''),
            String(payload.codigoCC || ''),
            String(payload.aprovadorNome || ''),
            String(payload.aprovadorUsername || ''),
            String(payload.urgencia || 'NORMAL'),
            String(payload.motivoUrgencia || ''),
            String(payload.justificativa || ''),
            status,
            JSON.stringify(Array.isArray(payload.itens) ? payload.itens : []),
            Number(payload.valorTotalEstimado || 0),
            payload.exigePreAprovacao ? 1 : 0,
            JSON.stringify(Array.isArray(payload.historicoAprovacoes) ? payload.historicoAprovacoes : []),
            now,
            now
          ]
        });
        return res.status(200).json({ success: true, id, numero, status });
      }

      if (action === 'save_cot') {
        const id = String(payload.id || `cot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
        const numero = String(payload.numero || '').trim() || await generateNextDocNumero(client, 'suprimentos_cotacoes', 'COT');
        const status = isValidStatus(String(payload.status || '')) ? String(payload.status) : 'EMC';

        await client.execute({
          sql: `INSERT OR REPLACE INTO suprimentos_cotacoes (
            id, numero, rq_id, rq_numero, rq_ids_json, rq_numeros_json, unificada_ciclo,
            codigo_externo, departamento, centro_custo,
            solicitante_nome, propostas_json, valor_total_cotado, fornecedor_vencedor_nome,
            justificativa_excecao, status, comentario_aprovacao, criado_em, atualizado_em
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            id,
            numero,
            String(payload.rqId || ''),
            String(payload.rqNumero || ''),
            JSON.stringify(Array.isArray(payload.rqIds) ? payload.rqIds : []),
            JSON.stringify(Array.isArray(payload.rqNumeros) ? payload.rqNumeros : []),
            payload.unificadaCiclo ? 1 : 0,
            String(payload.codigoExterno || ''),
            String(payload.departamento || ''),
            String(payload.centroCusto || ''),
            String(payload.solicitanteNome || ''),
            JSON.stringify(Array.isArray(payload.propostas) ? payload.propostas : []),
            Number(payload.valorTotalCotado || 0),
            String(payload.fornecedorVencedorNome || ''),
            String(payload.justificativaExcecao || ''),
            status,
            String(payload.comentarioAprovacao || ''),
            String(payload.criadoEm || now),
            now
          ]
        });
        return res.status(200).json({ success: true, id, numero, status });
      }

      if (action === 'create_pc') {
        const id = String(payload.id || `pc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
        const numero = String(payload.numero || '').trim() || await generateNextDocNumero(client, 'suprimentos_pedidos', 'PC');
        const status = isValidStatus(String(payload.status || '')) ? String(payload.status) : 'PED';

        await client.execute({
          sql: `INSERT INTO suprimentos_pedidos (
            id, numero, cot_id, cot_numero, rq_id, rq_numero, codigo_externo,
            fornecedor_nome, fornecedor_email, valor_total, data_prevista_entrega,
            observacoes, itens_json, status, criado_em, atualizado_em
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            id,
            numero,
            String(payload.cotId || ''),
            String(payload.cotNumero || ''),
            String(payload.rqId || ''),
            String(payload.rqNumero || ''),
            String(payload.codigoExterno || ''),
            String(payload.fornecedorNome || ''),
            String(payload.fornecedorEmail || ''),
            Number(payload.valorTotal || 0),
            String(payload.dataPrevistaEntrega || ''),
            String(payload.observacoes || ''),
            JSON.stringify(Array.isArray(payload.itens) ? payload.itens : []),
            status,
            now,
            now
          ]
        });
        return res.status(200).json({ success: true, id, numero, status });
      }

      if (action === 'update_pc_downward') {
        const pcId = String(payload.id || '');
        if (!pcId) return res.status(400).json({ error: 'ID do Pedido de Compra é obrigatório.' });
        const curRes = await client.execute({
          sql: `SELECT valor_total FROM suprimentos_pedidos WHERE id = ? LIMIT 1`,
          args: [pcId]
        });
        const curRow = curRes?.rows?.[0];
        if (!curRow) return res.status(404).json({ error: 'Pedido de Compra não encontrado.' });
        const currentValor = Number(curRow.valor_total || 0);
        const novoValor = Number(payload.valorTotal ?? currentValor);
        if (novoValor > currentValor + 0.001 || novoValor < 0) {
          return res.status(400).json({ error: 'Edição do Pedido de Compra é permitida apenas para baixo.' });
        }
        await client.execute({
          sql: `UPDATE suprimentos_pedidos SET valor_total = ?, itens_json = ?, observacoes = ?, atualizado_em = ? WHERE id = ?`,
          args: [
            novoValor,
            JSON.stringify(Array.isArray(payload.itens) ? payload.itens : []),
            String(payload.observacoes || ''),
            now,
            pcId
          ]
        });
        return res.status(200).json({ success: true, id: pcId, valorTotal: novoValor });
      }

      if (action === 'update_status' || action === 'decide_rq' || action === 'decide_cot') {
        const target = String(payload.target || (action === 'decide_cot' ? 'cotacao' : 'requisicao'));
        const docId = String(payload.id || payload.rqId || payload.cotId || '');
        const nextStatus = String(payload.status || '');
        if (!docId || !isValidStatus(nextStatus)) {
          return res.status(400).json({ error: 'ID do documento e status válido da máquina de estados são obrigatórios.' });
        }

        const table =
          target === 'pedido'
            ? 'suprimentos_pedidos'
            : target === 'cotacao'
              ? 'suprimentos_cotacoes'
              : 'suprimentos_requisicoes';

        await client.execute({
          sql: `UPDATE ${table} SET status = ?, atualizado_em = ? WHERE id = ?`,
          args: [nextStatus, now, docId]
        });
        return res.status(200).json({ success: true, id: docId, status: nextStatus });
      }

      if (action === 'register_arrival') {
        const id = String(payload.id || `rec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
        const pcId = String(payload.pcId || '').trim();
        const nfNumero = String(payload.nfNumero || '').trim();
        if (!pcId || !nfNumero) {
          return res.status(400).json({ error: 'PC e número da NF são obrigatórios na portaria.' });
        }
        await client.execute({
          sql: `INSERT OR REPLACE INTO suprimentos_recebimentos (
            id, pc_id, pc_numero, fornecedor_nome, nf_numero, nf_valor, volumes,
            foto_evidencia, foto_nome, observacao_portaria, itens_conferidos_json,
            divergencia_detectada, dentro_tolerancia, motivo_divergencia, status,
            historico_json, registrado_por, registrado_em, atualizado_em
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, '', 'AGUARDANDO_CONFERENCIA', ?, ?, ?, ?)`,
          args: [
            id,
            pcId,
            String(payload.pcNumero || ''),
            String(payload.fornecedorNome || ''),
            nfNumero,
            Number(payload.nfValor || 0),
            Math.max(1, Number(payload.volumes || 1)),
            String(payload.fotoEvidenciaDataUrl || ''),
            String(payload.fotoNome || ''),
            String(payload.observacaoPortaria || ''),
            JSON.stringify(Array.isArray(payload.itensConferidos) ? payload.itensConferidos : []),
            JSON.stringify(Array.isArray(payload.historico) ? payload.historico : []),
            String(payload.registradoPor || authedUser.name || authedUser.username || ''),
            String(payload.registradoEm || now),
            now
          ]
        });
        return res.status(200).json({ success: true, id, status: 'AGUARDANDO_CONFERENCIA' });
      }

      if (action === 'confirm_inspection') {
        const id = String(payload.id || '').trim();
        const pcId = String(payload.pcId || '').trim();
        const nextStatus = String(payload.status || '');
        if (!id || !isValidStatus(nextStatus)) {
          return res.status(400).json({ error: 'Recebimento e status válido (EPA, PRG ou REC) são obrigatórios.' });
        }
        await client.execute({
          sql: `UPDATE suprimentos_recebimentos
                SET itens_conferidos_json = ?, divergencia_detectada = ?, dentro_tolerancia = ?,
                    motivo_divergencia = ?, status = ?, historico_json = ?,
                    conferido_por = ?, conferido_em = ?, atualizado_em = ?
                WHERE id = ?`,
          args: [
            JSON.stringify(Array.isArray(payload.itensConferidos) ? payload.itensConferidos : []),
            payload.divergenciaDetectada ? 1 : 0,
            payload.dentroToleranciaPar16 === false ? 0 : 1,
            String(payload.motivoDivergencia || ''),
            nextStatus,
            JSON.stringify(Array.isArray(payload.historico) ? payload.historico : []),
            String(payload.conferidoPor || authedUser.name || authedUser.username || ''),
            String(payload.conferidoEm || now),
            now,
            id
          ]
        });
        if (pcId) {
          await client.execute({
            sql: `UPDATE suprimentos_pedidos SET status = ?, atualizado_em = ? WHERE id = ?`,
            args: [nextStatus, now, pcId]
          });
        }

        // A3: Entrada automática no estoque com custo médio ponderado e histórico de preços
        if (nextStatus === 'REC' || nextStatus === 'EPA') {
          const docRef = `C10-${id}`;
          const dupCheck = await client.execute({
            sql: `SELECT id FROM suprimentos_movimentacoes WHERE documento_ref = ? AND tipo = 'ENTRADA' LIMIT 1`,
            args: [docRef]
          });
          if (!dupCheck?.rows?.length) {
            const usuarioNome = String(payload.conferidoPor || authedUser.name || authedUser.username || '');
            const itensArr = Array.isArray(payload.itensConferidos) ? payload.itensConferidos : [];
            const fornecedorNome = String(payload.fornecedorNome || '');
            const pcNumero = String(payload.pcNumero || pcId);

            for (const item of itensArr) {
              const qtdEnt = Number(item?.qtdRecebida || 0);
              if (qtdEnt <= 0 || item?.avaria) continue;
              const codigo = String(item.codigo || '').trim();
              const desc = String(item.descricao || codigo);
              const unit = Number(item.valorUnitario || 0);

              const matInfo = await client.execute({
                sql: `SELECT id, local_padrao, estoque_minimo, tipo_controle FROM suprimentos_materiais WHERE UPPER(codigo) = UPPER(?) LIMIT 1`,
                args: [codigo]
              }).catch(() => ({ rows: [] }));
              const matRow = matInfo?.rows?.[0];
              if (matRow && String(matRow.tipo_controle || '').toUpperCase() === 'SERVICO') continue;

              const localEstoque = String(matRow?.local_padrao || 'Papelaria');
              const saldoRes = await client.execute({
                sql: `SELECT id, material_id, saldo_fisico, custo_medio FROM suprimentos_estoque_saldos WHERE UPPER(codigo_material) = UPPER(?) AND local_estoque = ? LIMIT 1`,
                args: [codigo, localEstoque]
              });
              const cur = saldoRes?.rows?.[0];
              if (cur) {
                const sAtual = Number(cur.saldo_fisico || 0);
                const cAtual = Number(cur.custo_medio || unit);
                const novoSaldo = Number((sAtual + qtdEnt).toFixed(4));
                const novoCusto = novoSaldo > 0 ? Number(((sAtual * cAtual + qtdEnt * unit) / novoSaldo).toFixed(4)) : unit;
                await client.execute({
                  sql: `UPDATE suprimentos_estoque_saldos SET saldo_fisico = ?, custo_medio = ?, atualizado_em = ? WHERE id = ?`,
                  args: [novoSaldo, novoCusto, now, cur.id]
                });
              } else {
                const matId = String(matRow?.id || `mat-c10-${codigo}`);
                await client.execute({
                  sql: `INSERT INTO suprimentos_estoque_saldos (id, material_id, codigo_material, descricao_material, unidade, local_estoque, saldo_fisico, saldo_reservado, custo_medio, estoque_minimo, critico, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, 0, ?)`,
                  args: [`saldo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, matId, codigo, desc, String(item.unidade || 'UN'), localEstoque, qtdEnt, unit, Number(matRow?.estoque_minimo || 0), now]
                });
              }

              await client.execute({
                sql: `INSERT INTO suprimentos_movimentacoes (id, material_id, codigo_material, local_estoque, tipo, quantidade, custo_unitario, centro_custo, documento_ref, observacao, usuario_nome, criado_em) VALUES (?, ?, ?, ?, 'ENTRADA', ?, ?, '', ?, ?, ?, ?)`,
                args: [`mov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, String(matRow?.id || `mat-c10-${codigo}`), codigo, localEstoque, qtdEnt, unit, docRef, `Entrada automática C10 (${pcNumero})`, usuarioNome, now]
              });

              if (unit > 0) {
                const custoTot = Number((qtdEnt * unit).toFixed(2));
                await client.execute({
                  sql: `INSERT INTO suprimentos_precos_historico (id, codigo_material, descricao_material, unidade_base, fornecedor_nome, valor_unitario, quantidade, custo_total, pc_numero, documento_ref, registrado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                  args: [`prc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, codigo, desc, String(item.unidade || 'UN'), fornecedorNome, unit, qtdEnt, custoTot, pcNumero, pcNumero, now]
                });
              }
            }
          }
        }
        return res.status(200).json({ success: true, id, status: nextStatus });
      }

      if (action === 'deliver_fiscal') {
        const id = String(payload.id || '').trim();
        const pcId = String(payload.pcId || '').trim();
        if (!id) {
          return res.status(400).json({ error: 'ID do recebimento é obrigatório para entrega ao fiscal.' });
        }
        await client.execute({
          sql: `UPDATE suprimentos_recebimentos
                SET status = 'CON', historico_json = ?, entregue_fiscal_por = ?, entregue_fiscal_em = ?, atualizado_em = ?
                WHERE id = ?`,
          args: [
            JSON.stringify(Array.isArray(payload.historico) ? payload.historico : []),
            String(payload.entregueFiscalPor || authedUser.name || authedUser.username || ''),
            String(payload.entregueFiscalEm || now),
            now,
            id
          ]
        });
        if (pcId) {
          await client.execute({
            sql: `UPDATE suprimentos_pedidos SET status = 'CON', atualizado_em = ? WHERE id = ?`,
            args: [now, pcId]
          });
        }
        return res.status(200).json({ success: true, id, status: 'CON' });
      }

      if (action === 'register_service_acceptance') {
        const id = String(payload.id || `srv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
        const pcId = String(payload.pcId || '').trim();
        const nextStatus = String(payload.status || '');
        const nota = Math.min(5, Math.max(1, Math.round(Number(payload.nota || 5))));
        if (!pcId || !isValidStatus(nextStatus)) {
          return res.status(400).json({ error: 'Pedido de Compra e status válido são obrigatórios no aceite de serviço.' });
        }
        await client.execute({
          sql: `INSERT OR REPLACE INTO suprimentos_aceites_servico (
            id, pc_id, pc_numero, fornecedor_nome, tipo_execucao, nota, comentario,
            evidencia_data, evidencia_nome, status, historico_json, registrado_por, registrado_em, atualizado_em
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            id,
            pcId,
            String(payload.pcNumero || ''),
            String(payload.fornecedorNome || ''),
            String(payload.tipoExecucao || 'TOTAL'),
            nota,
            String(payload.comentario || ''),
            String(payload.evidenciaDataUrl || ''),
            String(payload.evidenciaNome || ''),
            nextStatus,
            JSON.stringify(Array.isArray(payload.historico) ? payload.historico : []),
            String(payload.registradoPor || authedUser.name || authedUser.username || ''),
            String(payload.registradoEm || now),
            now
          ]
        });
        await client.execute({
          sql: `UPDATE suprimentos_pedidos SET status = ?, atualizado_em = ? WHERE id = ?`,
          args: [nextStatus, now, pcId]
        });
        return res.status(200).json({ success: true, id, status: nextStatus });
      }

      if (action === 'create_rm') {
        const id = String(payload.id || `rm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
        const numero = String(payload.numero || '').trim() || await generateNextDocNumero(client, 'suprimentos_requisicoes_material', 'RM');
        const localEstoque = String(payload.localEstoque || 'Sacarias');
        const itensArr = Array.isArray(payload.itens) ? payload.itens : [];
        if (!itensArr.length) {
          return res.status(400).json({ error: 'Informe ao menos um item na requisição de material.' });
        }

        for (const item of itensArr) {
          const qtd = Number(item.quantidade || 0);
          const sRes = await client.execute({
            sql: `SELECT id, saldo_fisico, saldo_reservado FROM suprimentos_estoque_saldos WHERE UPPER(codigo_material) = UPPER(?) AND local_estoque = ? LIMIT 1`,
            args: [String(item.codigo || ''), localEstoque]
          });
          const sRow = sRes?.rows?.[0];
          if (!sRow) {
            return res.status(400).json({ error: `Item ${item.codigo} sem saldo em ${localEstoque}.` });
          }
          const disp = Number(sRow.saldo_fisico || 0) - Number(sRow.saldo_reservado || 0);
          if (qtd <= 0 || qtd > disp) {
            return res.status(400).json({ error: `Saldo disponível insuficiente para ${item.codigo} (disponível: ${disp}).` });
          }
          await client.execute({
            sql: `UPDATE suprimentos_estoque_saldos SET saldo_reservado = saldo_reservado + ?, atualizado_em = ? WHERE id = ?`,
            args: [qtd, now, sRow.id]
          });
          await client.execute({
            sql: `INSERT INTO suprimentos_movimentacoes (id, material_id, codigo_material, local_estoque, tipo, quantidade, custo_unitario, centro_custo, documento_ref, observacao, usuario_nome, criado_em) VALUES (?, ?, ?, ?, 'RESERVA', ?, 0, ?, ?, ?, ?, ?)`,
            args: [`mov-res-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, String(item.materialId || item.codigo), String(item.codigo), localEstoque, qtd, String(payload.centroCusto || ''), numero, `Reserva ${numero}`, String(payload.solicitanteNome || authedUser.name || authedUser.username || ''), now]
          });
        }

        const status = payload.exigeAprovacao ? 'AGUARDANDO_APROVACAO' : 'ABERTA';
        await client.execute({
          sql: `INSERT INTO suprimentos_requisicoes_material (id, numero, rq_id, local_estoque, solicitante_nome, departamento, centro_custo, itens_json, exige_aprovacao, status, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [id, numero, String(payload.rqId || ''), localEstoque, String(payload.solicitanteNome || authedUser.name || authedUser.username || ''), String(payload.departamento || ''), String(payload.centroCusto || ''), JSON.stringify(itensArr), payload.exigeAprovacao ? 1 : 0, status, now, now]
        });
        return res.status(200).json({ success: true, id, numero, status });
      }

      if (action === 'approve_rm') {
        const id = String(payload.id || '').trim();
        if (!id) return res.status(400).json({ error: 'ID da RM obrigatório.' });
        await client.execute({
          sql: `UPDATE suprimentos_requisicoes_material SET status = 'APROVADA', aprovado_por = ?, aprovado_em = ?, atualizado_em = ? WHERE id = ?`,
          args: [String(payload.aprovadoPor || authedUser.name || authedUser.username || ''), now, now, id]
        });
        return res.status(200).json({ success: true, id, status: 'APROVADA' });
      }

      if (action === 'deliver_rm') {
        const id = String(payload.id || '').trim();
        const rmRes = await client.execute({ sql: `SELECT * FROM suprimentos_requisicoes_material WHERE id = ? LIMIT 1`, args: [id] });
        const rm = rmRes?.rows?.[0];
        if (!rm) return res.status(404).json({ error: 'Requisição de material não encontrada.' });
        if (String(rm.status) === 'AGUARDANDO_APROVACAO') {
          return res.status(400).json({ error: 'Item crítico exige aprovação (PAR-14) antes da retirada.' });
        }
        if (String(rm.status) === 'ENTREGUE') {
          return res.status(400).json({ error: 'RM já entregue.' });
        }
        const itensArr = JSON.parse(String(rm.itens_json || '[]'));
        for (const item of itensArr) {
          const qtd = Number(item.quantidade || 0);
          const sRes = await client.execute({
            sql: `SELECT id, saldo_fisico, saldo_reservado, custo_medio FROM suprimentos_estoque_saldos WHERE UPPER(codigo_material) = UPPER(?) AND local_estoque = ? LIMIT 1`,
            args: [String(item.codigo || ''), String(rm.local_estoque)]
          });
          const sRow = sRes?.rows?.[0];
          if (!sRow || Number(sRow.saldo_fisico || 0) - qtd < 0) {
            return res.status(400).json({ error: `Bloqueio de saldo negativo para ${item.codigo}.` });
          }
          const novaRes = Math.max(0, Number(sRow.saldo_reservado || 0) - qtd);
          await client.execute({
            sql: `UPDATE suprimentos_estoque_saldos SET saldo_fisico = saldo_fisico - ?, saldo_reservado = ?, atualizado_em = ? WHERE id = ?`,
            args: [qtd, novaRes, now, sRow.id]
          });
          await client.execute({
            sql: `INSERT INTO suprimentos_movimentacoes (id, material_id, codigo_material, local_estoque, tipo, quantidade, custo_unitario, centro_custo, documento_ref, observacao, usuario_nome, criado_em) VALUES (?, ?, ?, ?, 'SAIDA', ?, ?, ?, ?, ?, ?, ?)`,
            args: [`mov-sai-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, String(item.materialId || item.codigo), String(item.codigo), String(rm.local_estoque), qtd, Number(sRow.custo_medio || 0), String(rm.centro_custo || rm.departamento || ''), String(rm.numero), `Retirada ${rm.numero}`, String(authedUser.name || authedUser.username || ''), now]
          });
        }
        await client.execute({
          sql: `UPDATE suprimentos_requisicoes_material SET status = 'ENTREGUE', atualizado_em = ? WHERE id = ?`,
          args: [now, id]
        });
        return res.status(200).json({ success: true, id, status: 'ENTREGUE' });
      }

      if (action === 'transfer_stock') {
        const codigo = String(payload.codigoMaterial || '').trim();
        const origem = String(payload.localOrigem || '').trim();
        const destino = String(payload.localDestino || '').trim();
        const qtd = Number(payload.quantidade || 0);
        if (!codigo || !origem || !destino || origem === destino || qtd <= 0) {
          return res.status(400).json({ error: 'Dados inválidos para transferência entre locais.' });
        }
        const origRes = await client.execute({
          sql: `SELECT * FROM suprimentos_estoque_saldos WHERE UPPER(codigo_material) = UPPER(?) AND local_estoque = ? LIMIT 1`,
          args: [codigo, origem]
        });
        const orig = origRes?.rows?.[0];
        if (!orig) return res.status(404).json({ error: `Item ${codigo} sem saldo em ${origem}.` });
        const disp = Number(orig.saldo_fisico || 0) - Number(orig.saldo_reservado || 0);
        if (qtd > disp) {
          return res.status(400).json({ error: `Saldo disponível insuficiente em ${origem} (${disp}).` });
        }
        await client.execute({
          sql: `UPDATE suprimentos_estoque_saldos SET saldo_fisico = saldo_fisico - ?, atualizado_em = ? WHERE id = ?`,
          args: [qtd, now, orig.id]
        });
        const destRes = await client.execute({
          sql: `SELECT * FROM suprimentos_estoque_saldos WHERE UPPER(codigo_material) = UPPER(?) AND local_estoque = ? LIMIT 1`,
          args: [codigo, destino]
        });
        const dest = destRes?.rows?.[0];
        if (dest) {
          await client.execute({
            sql: `UPDATE suprimentos_estoque_saldos SET saldo_fisico = saldo_fisico + ?, atualizado_em = ? WHERE id = ?`,
            args: [qtd, now, dest.id]
          });
        } else {
          await client.execute({
            sql: `INSERT INTO suprimentos_estoque_saldos (id, material_id, codigo_material, descricao_material, unidade, local_estoque, saldo_fisico, saldo_reservado, custo_medio, estoque_minimo, critico, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`,
            args: [`saldo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, String(orig.material_id), String(orig.codigo_material), String(orig.descricao_material), String(orig.unidade || 'UN'), destino, qtd, Number(orig.custo_medio || 0), Number(orig.estoque_minimo || 0), orig.critico ? 1 : 0, now]
          });
        }
        const docRef = String(payload.docRef || `TRF-${Date.now()}`);
        const usuarioNome = String(payload.usuarioNome || authedUser.name || authedUser.username || '');
        await client.execute({
          sql: `INSERT INTO suprimentos_movimentacoes (id, material_id, codigo_material, local_estoque, tipo, quantidade, custo_unitario, centro_custo, documento_ref, observacao, usuario_nome, criado_em) VALUES (?, ?, ?, ?, 'SAIDA', ?, ?, '', ?, ?, ?, ?)`,
          args: [`mov-ts-${Date.now()}`, String(orig.material_id), codigo, origem, qtd, Number(orig.custo_medio || 0), docRef, `Transferência para ${destino}`, usuarioNome, now]
        });
        await client.execute({
          sql: `INSERT INTO suprimentos_movimentacoes (id, material_id, codigo_material, local_estoque, tipo, quantidade, custo_unitario, centro_custo, documento_ref, observacao, usuario_nome, criado_em) VALUES (?, ?, ?, ?, 'ENTRADA', ?, ?, '', ?, ?, ?, ?)`,
          args: [`mov-te-${Date.now() + 1}`, String(orig.material_id), codigo, destino, qtd, Number(orig.custo_medio || 0), docRef, `Transferência de ${origem}`, usuarioNome, now]
        });
        return res.status(200).json({ success: true, id: docRef });
      }

      if (action === 'save_contract') {
        const id = String(payload.id || `ctr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
        const numero = String(payload.numero || '').trim() || await generateNextDocNumero(client, 'suprimentos_contratos', 'CTR');
        if (!String(payload.fornecedorNome || '').trim() || !String(payload.objeto || '').trim()) {
          return res.status(400).json({ error: 'Fornecedor e objeto do contrato são obrigatórios.' });
        }
        await client.execute({
          sql: `INSERT OR REPLACE INTO suprimentos_contratos (
            id, numero, fornecedor_nome, objeto, valor_mensal, data_inicio, data_fim,
            indice_reajuste, responsavel, departamento, centro_custo, status, conferencias_json, criado_em, atualizado_em
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            id,
            numero,
            String(payload.fornecedorNome || ''),
            String(payload.objeto || ''),
            Number(payload.valorMensal || 0),
            String(payload.dataInicio || now.slice(0, 10)),
            String(payload.dataFim || now.slice(0, 10)),
            String(payload.indiceReajuste || 'IGP-M / IPCA'),
            String(payload.responsavel || ''),
            String(payload.departamento || ''),
            String(payload.centroCusto || ''),
            String(payload.status || 'ATIVO'),
            JSON.stringify(Array.isArray(payload.conferenciasMensais) ? payload.conferenciasMensais : []),
            String(payload.criadoEm || now),
            now
          ]
        });
        return res.status(200).json({ success: true, id, numero });
      }

      if (action === 'register_contract_check') {
        const id = String(payload.id || '').trim();
        if (!id) return res.status(400).json({ error: 'ID do contrato é obrigatório.' });
        await client.execute({
          sql: `UPDATE suprimentos_contratos SET conferencias_json = ?, atualizado_em = ? WHERE id = ?`,
          args: [JSON.stringify(Array.isArray(payload.conferenciasMensais) ? payload.conferenciasMensais : []), now, id]
        });
        return res.status(200).json({ success: true, id });
      }

      return res.status(400).json({ error: 'Ação desconhecida em /api/compras-workflow.' });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (err: any) {
    console.error('[API /api/compras-workflow] Erro:', err);
    return res.status(500).json({ error: err?.message || 'Erro interno no fluxo de Compras e Suprimentos.' });
  }
}
