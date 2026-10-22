const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createClient } = require('@libsql/client');
const XLSX = require('xlsx');
const firebase = require('firebase/compat/app');
require('firebase/compat/firestore');

// Carregamento de configuração a partir de variáveis de ambiente
let envFile = {};
try {
  const envPath = path.resolve(__dirname, '..', '.env');
  if (fs.existsSync(envPath)) {
    const envContent = fs.readFileSync(envPath, 'utf8');
    envContent.split('\n').forEach(line => {
      const match = line.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (match) {
        const key = match[1];
        let value = match[2] || '';
        if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
        if (value.startsWith("'") && value.endsWith("'")) value = value.slice(1, -1);
        envFile[key] = value.trim();
      }
    });
  }
} catch (_) {}

const TURSO_URL = process.env.TURSO_DATABASE_URL || process.env.VITE_TURSO_DATABASE_URL || envFile.TURSO_DATABASE_URL || envFile.VITE_TURSO_DATABASE_URL;
const TURSO_TOKEN = process.env.TURSO_AUTH_TOKEN || process.env.VITE_TURSO_AUTH_TOKEN || envFile.TURSO_AUTH_TOKEN || envFile.VITE_TURSO_AUTH_TOKEN;

if (!TURSO_URL || !TURSO_TOKEN) {
  console.warn('[Aviso] Variáveis de configuração do Turso (TURSO_DATABASE_URL / TURSO_AUTH_TOKEN) não fornecidas. O backup SQL será ignorado ou usará Firestore.');
}

const firebaseConfig = {
  apiKey: "AIzaSyAgOhrsEJ1RJUnMbbrjvv9SqDBRPBTPE_k",
  authDomain: "talos-capricornio-app.firebaseapp.com",
  projectId: "talos-capricornio-app",
  storageBucket: "talos-capricornio-app.firebasestorage.app",
  messagingSenderId: "184466357457",
  appId: "1:184466357457:web:916b4715485263bed119f0"
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}
const firestoreDb = firebase.firestore();

// Formatar bytes legíveis
function formatBytes(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

async function runGlobalBackup(tipoExecucao = 'AUTOMATICO') {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const dateStr = `${yyyy}-${mm}-${dd}`;
  const dataStr = dateStr;
  const horaStr = now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  console.log(`=======================================================`);
  console.log(`[Backup Global Capri Nexus] Iniciando (${tipoExecucao}) em ${dateStr} às ${horaStr}...`);
  console.log(`=======================================================`);

  // 1. Extrair Boletim de Produção do Turso
  console.log(`[1/3] Conectando ao Banco Turso (Produção do Armazém)...`);
  let boletimProducaoRows = [];
  const errosColeta = [];
  try {
    const tursoClient = createClient({
      url: TURSO_URL,
      authToken: TURSO_TOKEN
    });
    const resTurso = await tursoClient.execute('SELECT * FROM boletim_producao ORDER BY data DESC, id ASC;');
    boletimProducaoRows = resTurso.rows;
    console.log(`  -> Turso: ${boletimProducaoRows.length} registros extraídos.`);
  } catch (tursoErr) {
    console.warn(`  -> Falha ao ler Turso SQL (boletim_producao):`, tursoErr.message);
    errosColeta.push(`Turso SQL (boletim_producao): ${tursoErr.message}`);
  }

  // 2. Extrair Coleções Canônicas Completas do Cloud Firestore
  console.log(`[2/3] Conectando ao Cloud Firestore (Catálogo Canônico Integral)...`);
  const firestoreCollections = [
    // Operações
    { key: 'guias', label: 'Guias da Balança' },
    { key: 'patio_logistica', label: 'Pátio e Logística' },
    { key: 'produtividade_operacional', label: 'Produtividade Operacional' },
    { key: 'logistica_balanca', label: 'Logística da Balança' },
    { key: 'controle_lotes_balanca', label: 'Controle de Lotes da Balança' },
    { key: 'movimentacao_carga', label: 'Movimentação de Carga' },
    { key: 'cafe_terceiros', label: 'Café de Terceiros' },
    { key: 'consumo_glp', label: 'Consumo de GLP' },
    { key: 'fog', label: 'Termonebulização (FOG)' },
    { key: 'controle_goteiras', label: 'Controle de Goteiras e Pluviometria' },
    // Manutenção e Qualidade
    { key: 'ordens_servico', label: 'Ordens de Serviço (O.S)', containsMediaReferences: true },
    { key: 'tickets', label: 'Tickets Legados' },
    { key: 'capricornio_assets', label: 'Ativos e Máquinas (Legado)' },
    { key: 'inventario_patrimonial', label: 'Inventário Patrimonial e Ativos', containsMediaReferences: true },
    { key: 'manutencao_preventivas', label: 'Planos Preventivos' },
    { key: 'maintenancePlans', label: 'Planos de Manutenção (Legado)' },
    { key: '_configuracoes', label: 'Configurações de Sequenciamento (O.S)' },
    { key: 'configuracoes_sistema', label: 'Configurações do Sistema CMMS' },
    { key: 'almoxarifado_itens', label: 'Almoxarifado - Itens e Peças' },
    { key: 'almoxarifado_movimentacoes', label: 'Almoxarifado - Kardex / Movimentações' },
    { key: 'almoxarifado_solicitacoes', label: 'Almoxarifado - Requisições de Compra' },
    { key: 'almoxarifado_config', label: 'Almoxarifado - Configurações e Categorias' },
    { key: 'inventory', label: 'Inventário Almoxarifado (Legado)' },
    { key: 'nc_ac2_records', label: 'NC/AC 2 Integrada (SGQ)', containsMediaReferences: true },
    { key: 'nc_ac_records', label: 'Não Conformidades (Legado SGQ)' },
    { key: 'plano_acao', label: 'Planos de Ação 5W2H' },
    // Gestão e RH
    { key: 'users', label: 'Colaboradores e Contas' },
    { key: 'horas_extras', label: 'Horas Extras - Lançamentos' },
    { key: 'horas_extras_colaboradores', label: 'Horas Extras - Cadastro de Colaboradores' },
    { key: 'absenteismo_registros', label: 'Absenteísmo e Presença' },
    { key: 'nuvem_ideias', label: 'Nuvem de Ideias' },
    { key: 'avaliacao_desempenho', label: 'Avaliação de Desempenho' },
    // Administração e Segurança
    { key: 'auditLogs', label: 'Logs de Auditoria Administrativa' },
    { key: 'notifications', label: 'Notificações do Sistema' },
    { key: 'recycle_bin', label: 'Lixeira de Segurança (Recycle Bin)' },
    { key: 'system_backups', label: 'Histórico de Backups' }
  ];

  const firestoreData = {};
  const origensManifesto = [
    {
      key: 'boletim_producao',
      label: 'Registro Operacional (Turso SQL)',
      contagem: boletimProducaoRows.length,
      status: boletimProducaoRows.length > 0 ? 'OK' : (errosColeta.some(e => e.includes('Turso')) ? 'ERRO' : 'OK'),
      storageType: 'TURSO_SQL'
    }
  ];

  for (const item of firestoreCollections) {
    try {
      const snap = await firestoreDb.collection(item.key).get();
      const docs = [];
      snap.forEach(doc => {
        const d = doc.data();
        // Serializar timestamps
        const serialized = { id: doc.id };
        for (const [k, v] of Object.entries(d)) {
          if (v && typeof v.toDate === 'function') {
            serialized[k] = v.toDate().toISOString();
          } else if (v instanceof Date) {
            serialized[k] = v.toISOString();
          } else {
            serialized[k] = v;
          }
        }

        // Sanitização estrita de credenciais
        if (item.key === 'users') {
          delete serialized.password;
          delete serialized.senha;
          delete serialized.passwordHash;
          delete serialized.sessionToken;
          delete serialized.token;
          delete serialized.refreshToken;
        }

        docs.push(serialized);
      });
      firestoreData[item.key] = docs;
      origensManifesto.push({
        key: item.key,
        label: item.label,
        contagem: docs.length,
        status: 'OK',
        storageType: 'FIRESTORE',
        containsMediaReferences: item.containsMediaReferences || false
      });
      console.log(`  -> Firestore [${item.label}]: ${docs.length} registros.`);
    } catch (err) {
      console.warn(`  -> Falha ao ler [${item.key}]:`, err.message);
      firestoreData[item.key] = [];
      errosColeta.push(`${item.label} (${item.key}): ${err.message}`);
      origensManifesto.push({
        key: item.key,
        label: item.label,
        contagem: 0,
        status: 'ERRO',
        erro: err.message,
        storageType: 'FIRESTORE',
        containsMediaReferences: item.containsMediaReferences || false
      });
    }
  }

  // Classificação verídica do status
  const statusGeral = errosColeta.length === 0
    ? 'COMPLETO'
    : (origensManifesto.some(o => o.status === 'OK' && o.contagem > 0) ? 'PARCIAL' : 'FALHO');

  // 3. Montar Snapshot Estruturado JSON
  const backupDir = path.join(__dirname, '..', 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const jsonFilename = `backup_capri_nexus_${dateStr}.json`;
  const jsonPath = path.join(backupDir, jsonFilename);
  const jsonLatestPath = path.join(backupDir, 'backup_capri_nexus_LATEST.json');

  const totalRegs = boletimProducaoRows.length + Object.values(firestoreData).reduce((a, b) => a + (Array.isArray(b) ? b.length : 0), 0);

  const dadosParaChecksum = JSON.stringify({
    boletim_producao: boletimProducaoRows,
    ...firestoreData
  });
  const checksumCalculado = crypto.createHash('sha256').update(dadosParaChecksum).digest('hex');

  const snapshot = {
    sistema: 'CAPRI NEXUS',
    manifestVersion: 'CAPRI_NEXUS_BACKUP_V3',
    tipo: tipoExecucao,
    statusGeral,
    timestampIso: now.toISOString(),
    dataStr,
    horaStr,
    totalRegistros: totalRegs,
    checksumSha256: checksumCalculado,
    mediaNotice: 'Assinaturas digitais de O.S estão embutidas em Base64. Fotos de patrimônio e evidências de NCAC são referências canônicas de nuvem (Storage URLs).',
    manifesto: {
      origens: origensManifesto,
      geradoEm: now.toISOString(),
      destinoInformado: 'C:\\Users\\wjunior01\\OneDrive - ECOM\\SISTEMAS\\CAPRI_NEXUS\\backups\\',
      sincronizacaoNuvem: 'Armazenado no diretório local do OneDrive (sincronização gerenciada pelo cliente OneDrive do Windows)'
    },
    resumo: {
      boletim_producao: boletimProducaoRows.length,
      users: firestoreData.users?.length || 0,
      nc_ac2_records: firestoreData.nc_ac2_records?.length || 0,
      nc_ac_records: firestoreData.nc_ac_records?.length || 0,
      ordens_servico: firestoreData.ordens_servico?.length || 0,
      tickets: firestoreData.tickets?.length || 0,
      inventario_patrimonial: firestoreData.inventario_patrimonial?.length || 0,
      almoxarifado_itens: firestoreData.almoxarifado_itens?.length || 0,
      almoxarifado_movimentacoes: firestoreData.almoxarifado_movimentacoes?.length || 0,
      manutencao_preventivas: firestoreData.manutencao_preventivas?.length || 0,
      _configuracoes: firestoreData._configuracoes?.length || 0,
      configuracoes_sistema: firestoreData.configuracoes_sistema?.length || 0,
      guias: firestoreData.guias?.length || 0,
      auditLogs: firestoreData.auditLogs?.length || 0
    },
    tabelas: {
      boletim_producao: boletimProducaoRows,
      ...firestoreData
    }
  };

  fs.writeFileSync(jsonPath, JSON.stringify(snapshot, null, 2), 'utf8');
  fs.writeFileSync(jsonLatestPath, JSON.stringify(snapshot, null, 2), 'utf8');
  console.log(`[3/3] Arquivo JSON consolidado gravado com hash SHA-256: ${jsonFilename}`);

  // 4. Montar Planilha Excel Multi-Abas
  const workbook = XLSX.utils.book_new();

  // Aba 1: Boletim Produção
  const excelBoletimRows = boletimProducaoRows.map(r => ({
    'ID': r.id,
    'Data': r.data,
    'Turno': r.turno || '1º',
    'Setor': r.setor,
    'Atividade': r.atividade,
    'Sacas': Number(r.qtddSacas || 0),
    'Horas Produção': r.horasProducao || '00:00',
    'Horas sem Produção': r.horasSemProducao || '00:00',
    'Operação': r.tipoOperacao || 'PROPRIA',
    'Cliente / Terceiro': r.clienteTerceiro || '',
    'Sacas/Hora': Number(r.sacasPorHora || 0),
    'Taxa Utilização (%)': Number(r.taxaUtilizacao || 0),
    'Nº Colaboradores': Number(r.numColab || 0),
    'Nº Guia': r.numGuia || '',
    'Motivo Parada': r.motivoParada || '',
    'Observações': r.detalhes || '',
    'Atualizado Em': r.updatedAt || ''
  }));
  const wsBoletim = XLSX.utils.json_to_sheet(excelBoletimRows.length > 0 ? excelBoletimRows : [{ 'Aviso': 'Sem registros' }]);
  XLSX.utils.book_append_sheet(workbook, wsBoletim, 'Boletim Producao');

  // Aba 2: Usuários
  const excelUsersRows = firestoreData.users.map(u => ({
    'ID': u.id,
    'Nome': u.displayName || u.name || '',
    'Login / E-mail': u.email || u.username || '',
    'Cargo / Função': u.role || '',
    'Status': u.active !== false ? 'Ativo' : 'Inativo',
    'Criado Em': u.createdAt || ''
  }));
  const wsUsers = XLSX.utils.json_to_sheet(excelUsersRows.length > 0 ? excelUsersRows : [{ 'Aviso': 'Sem registros' }]);
  XLSX.utils.book_append_sheet(workbook, wsUsers, 'Usuarios');

  // Aba 3: Não Conformidades (NC/AC)
  const excelNcRows = firestoreData.nc_ac_records.map(n => ({
    'ID': n.id,
    'Código': n.codigo || '',
    'Título': n.titulo || '',
    'Tipo': n.tipo || '',
    'Status': n.status || '',
    'Severidade': n.severidade || '',
    'Setor': n.setor || '',
    'Responsável': n.responsavel || '',
    'Data Abertura': n.dataAbertura || '',
    'Prazo': n.prazo || '',
    'Data Conclusão': n.dataConclusao || ''
  }));
  const wsNc = XLSX.utils.json_to_sheet(excelNcRows.length > 0 ? excelNcRows : [{ 'Aviso': 'Sem registros' }]);
  XLSX.utils.book_append_sheet(workbook, wsNc, 'NC e Acoes Corretivas');

  // Aba 4: Ordens de Serviço
  const excelOsRows = firestoreData.tickets.map(t => ({
    'ID': t.id,
    'Número OS': t.ticketNumber || '',
    'Título': t.title || '',
    'Equipamento': t.equipment || '',
    'Status': t.status || '',
    'Prioridade': t.priority || '',
    'Tipo': t.maintenanceType || '',
    'Solicitante': t.requesterEmail || t.requesterName || '',
    'Técnico': t.assignedTo || '',
    'Data Criação': t.createdAt || '',
    'Data Conclusão': t.completedAt || ''
  }));
  const wsOs = XLSX.utils.json_to_sheet(excelOsRows.length > 0 ? excelOsRows : [{ 'Aviso': 'Sem registros' }]);
  XLSX.utils.book_append_sheet(workbook, wsOs, 'Ordens de Servico');

  // Aba 5: Ativos e Máquinas
  const excelAssetsRows = firestoreData.capricornio_assets.map(a => ({
    'ID': a.id,
    'Código / TAG': a.tag || a.code || '',
    'Nome do Ativo': a.name || '',
    'Setor / Localização': a.sector || a.location || '',
    'Status': a.status || '',
    'Fabricante': a.manufacturer || '',
    'Modelo': a.model || ''
  }));
  const wsAssets = XLSX.utils.json_to_sheet(excelAssetsRows.length > 0 ? excelAssetsRows : [{ 'Aviso': 'Sem registros' }]);
  XLSX.utils.book_append_sheet(workbook, wsAssets, 'Ativos e Maquinas');

  // Aba 6: Almoxarifado
  const excelInvRows = firestoreData.inventory.map(i => ({
    'ID': i.id,
    'Código': i.code || '',
    'Item / Descrição': i.name || i.description || '',
    'Quantidade': i.quantity || 0,
    'Unidade': i.unit || 'UN',
    'Localização': i.location || '',
    'Estoque Mínimo': i.minQuantity || 0
  }));
  const wsInv = XLSX.utils.json_to_sheet(excelInvRows.length > 0 ? excelInvRows : [{ 'Aviso': 'Sem registros' }]);
  XLSX.utils.book_append_sheet(workbook, wsInv, 'Almoxarifado');

  // Aba 7: Planos Preventivos
  const excelPlansRows = firestoreData.maintenancePlans.map(p => ({
    'ID': p.id,
    'Nome do Plano': p.name || '',
    'Periodicidade': p.frequency || '',
    'Ativo / TAG': p.assetTag || '',
    'Status': p.status || ''
  }));
  const wsPlans = XLSX.utils.json_to_sheet(excelPlansRows.length > 0 ? excelPlansRows : [{ 'Aviso': 'Sem registros' }]);
  XLSX.utils.book_append_sheet(workbook, wsPlans, 'Planos Manutencao');

  // Aba 8: Guias e Balança
  const excelGuiasRows = firestoreData.guias.map(g => ({
    'ID': g.id,
    'Número Guia': g.numeroGuia || '',
    'Tipo': g.tipo || '',
    'Motorista': g.motorista || '',
    'Placa': g.placa || '',
    'Status': g.status || '',
    'Peso Bruto': g.pesoBruto || 0,
    'Tara': g.tara || 0,
    'Líquido': g.pesoLiquido || 0,
    'Data Entrada': g.dataEntrada || ''
  }));
  const wsGuias = XLSX.utils.json_to_sheet(excelGuiasRows.length > 0 ? excelGuiasRows : [{ 'Aviso': 'Sem registros' }]);
  XLSX.utils.book_append_sheet(workbook, wsGuias, 'Guias e Balanca');

  // Aba 9: Logs de Auditoria (últimos 500)
  const excelLogsRows = firestoreData.auditLogs.slice(0, 500).map(l => ({
    'ID': l.id,
    'Data/Hora': l.createdAt || '',
    'Usuário': l.userEmail || '',
    'Ação': l.action || '',
    'Detalhes': JSON.stringify(l.details || {})
  }));
  const wsLogs = XLSX.utils.json_to_sheet(excelLogsRows.length > 0 ? excelLogsRows : [{ 'Aviso': 'Sem registros' }]);
  XLSX.utils.book_append_sheet(workbook, wsLogs, 'Logs Auditoria');

  // Salvar Excel
  const excelFilename = `backup_capri_nexus_${dateStr}.xlsx`;
  const excelPath = path.join(backupDir, excelFilename);
  const excelLatestPath = path.join(backupDir, 'backup_capri_nexus_LATEST.xlsx');

  XLSX.writeFile(workbook, excelPath);
  XLSX.writeFile(workbook, excelLatestPath);
  console.log(`[3/3] Planilha Excel Multi-Abas gravada: ${excelFilename}`);

  // 5. Calcular Tamanho e Registrar no Histórico de Backups
  const jsonStat = fs.statSync(jsonPath);
  const excelStat = fs.statSync(excelPath);
  const totalBytes = jsonStat.size + excelStat.size;

  const historyRecord = {
    id: `backup-${Date.now()}`,
    dataIso: now.toISOString(),
    dataStr,
    horaStr,
    tipo: tipoExecucao, // 'AUTOMATICO' ou 'MANUAL'
    statusGeral,
    nomeExcel: excelFilename,
    nomeJson: jsonFilename,
    tamanhoBytes: totalBytes,
    tamanhoFormatado: formatBytes(totalBytes),
    totalRegistros: snapshot.totalRegistros,
    resumo: snapshot.resumo,
    status: statusGeral === 'COMPLETO' ? 'CONCLUIDO' : (statusGeral === 'PARCIAL' ? 'PARCIAL' : 'FALHO'),
    caminhoOneDrive: 'C:\\Users\\wjunior01\\OneDrive - ECOM\\SISTEMAS\\CAPRI_NEXUS\\backups\\',
    checksumSha256: checksumCalculado,
    sincronizacaoNuvem: 'Armazenado no diretório local do OneDrive (sincronização do Windows)',
    errosLeitura: errosColeta.length > 0 ? errosColeta : undefined
  };

  // Salvar no arquivo local backups/backup_history.json
  const historyPath = path.join(backupDir, 'backup_history.json');
  let historyList = [];
  try {
    if (fs.existsSync(historyPath)) {
      historyList = JSON.parse(fs.readFileSync(historyPath, 'utf8'));
      if (!Array.isArray(historyList)) historyList = [];
    }
  } catch (_) {
    historyList = [];
  }
  historyList = [historyRecord, ...historyList.filter(h => h.dataStr !== dateStr || h.tipo !== tipoExecucao)].slice(0, 100);
  fs.writeFileSync(historyPath, JSON.stringify(historyList, null, 2), 'utf8');

  // Salvar no Cloud Firestore para a interface web de Administração ler em tempo real
  try {
    await firestoreDb.collection('system_backups').doc(historyRecord.id).set(historyRecord);
    console.log(`[Registro] Histórico sincronizado com o Cloud Firestore com status: ${statusGeral}.`);
  } catch (err) {
    console.warn(`[Aviso] Não foi possível sincronizar histórico com Firestore:`, err.message);
  }

  console.log(`=======================================================`);
  console.log(`STATUS DO BACKUP GLOBAL: ${statusGeral}`);
  console.log(`   Total de registros protegidos: ${snapshot.totalRegistros}`);
  console.log(`   Tamanho consolidado: ${formatBytes(totalBytes)}`);
  console.log(`   Checksum SHA-256: ${checksumCalculado}`);
  console.log(`   Diretório de destino: C:\\Users\\wjunior01\\OneDrive - ECOM\\SISTEMAS\\CAPRI_NEXUS\\backups\\`);
  if (errosColeta.length > 0) {
    console.log(`   Avisos de leitura (${errosColeta.length}):`);
    errosColeta.forEach(e => console.log(`     - ${e}`));
  }
  console.log(`=======================================================`);
}

// Suporte para passar parâmetro: node backup_diario.cjs --manual
const isManual = process.argv.includes('--manual');
runGlobalBackup(isManual ? 'MANUAL' : 'AUTOMATICO')
  .then(() => {
    process.exit(0);
  })
  .catch(err => {
    console.error('[ERRO CRÍTICO NO BACKUP]', err);
    process.exit(1);
  });
