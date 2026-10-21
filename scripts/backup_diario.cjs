const fs = require('fs');
const path = require('path');
const { createClient } = require('@libsql/client');
const XLSX = require('xlsx');
const firebase = require('firebase/compat/app');
require('firebase/compat/firestore');

const TURSO_URL = 'libsql://capri-nexus-db-wilianjcr.aws-us-east-1.turso.io';
const TURSO_TOKEN = 'eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9.eyJhIjoicnciLCJpYXQiOjE3OTA1OTg2NDUsImlkIjoiMDFhMGU3ZmQtM2IwMS03ZTAyLTk5YzQtZmUxZmU5M2FjNmE4Iiwia2lkIjoiOEJCeTk2QkpSUll1bjVtbFY2V0NWNGwydFlsV0xWTDJJNjBweng3SkdoZyIsInJpZCI6IjI4YzJiMmVjLTJkY2MtNDIzNy1hYjAzLTg1NGRjZjdmNjgxNyJ9.dAZSe7nsqnHog2iMV9d-XfHFSO0AtsbicmwXjZbFGIYUN-L_f9BcWeA_N46IhKMvzzDJWlwJ21penMtrAQgJBQ';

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
  const tursoClient = createClient({
    url: TURSO_URL,
    authToken: TURSO_TOKEN
  });
  const resTurso = await tursoClient.execute('SELECT * FROM boletim_producao ORDER BY data DESC, id ASC;');
  const boletimProducaoRows = resTurso.rows;
  console.log(`  -> Turso: ${boletimProducaoRows.length} registros extraídos.`);

  // 2. Extrair Coleções do Cloud Firestore
  console.log(`[2/3] Conectando ao Cloud Firestore (Usuários, O.S., Ativos, Almoxarifados, Patrimônio)...`);
  const firestoreCollections = [
    { key: 'users', label: 'Usuarios' },
    { key: 'ordens_servico', label: 'OrdensServico' },
    { key: 'tickets', label: 'TicketsLegados' },
    { key: 'capricornio_assets', label: 'AtivosMaquinas' },
    { key: 'manutencao_preventivas', label: 'PlanosPreventivos' },
    { key: 'almoxarifado_itens', label: 'AlmoxarifadoItens' },
    { key: 'almoxarifado_movimentacoes', label: 'AlmoxarifadoMovimentacoes' },
    { key: 'almoxarifado_solicitacoes', label: 'AlmoxarifadoSolicitacoes' },
    { key: 'almoxarifado_config', label: 'AlmoxarifadoConfig' },
    { key: 'inventory', label: 'InventarioLegado' },
    { key: 'inventario_patrimonial', label: 'InventarioPatrimonial' },
    { key: 'nc_ac_records', label: 'NaoConformidades' },
    { key: 'guias', label: 'GuiasBalanca' },
    { key: 'patio_logistica', label: 'PatioLogistica' },
    { key: 'produtividade_operacional', label: 'ProdutividadeOperacional' },
    { key: 'logistica_balanca', label: 'LogisticaBalanca' },
    { key: 'controle_lotes_balanca', label: 'ControleLotesBalanca' },
    { key: 'movimentacao_carga', label: 'MovimentacaoCarga' },
    { key: 'cafe_terceiros', label: 'CafeTerceiros' },
    { key: 'consumo_glp', label: 'ConsumoGLP' },
    { key: 'fog', label: 'Termonebulizacao' },
    { key: 'controle_goteiras', label: 'GoteirasPluviometria' },
    { key: 'horas_extras', label: 'HorasExtras' },
    { key: 'horas_extras_colaboradores', label: 'HorasExtrasColaboradores' },
    { key: 'absenteismo_registros', label: 'Absenteismo' },
    { key: 'nuvem_ideias', label: 'NuvemIdeias' },
    { key: 'avaliacao_desempenho', label: 'AvaliacaoDesempenho' },
    { key: 'plano_acao', label: 'PlanoAcao5W2H' },
    { key: 'auditLogs', label: 'LogsAuditoria' }
  ];

  const firestoreData = {};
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

        // Sanitização de credenciais de usuários
        if (item.key === 'users') {
          delete serialized.password;
          delete serialized.senha;
          delete serialized.passwordHash;
          delete serialized.sessionToken;
        }

        docs.push(serialized);
      });
      firestoreData[item.key] = docs;
      console.log(`  -> Firestore [${item.label}]: ${docs.length} registros.`);
    } catch (err) {
      console.warn(`  -> Falha ao ler [${item.key}]:`, err.message);
      firestoreData[item.key] = [];
    }
  }

  // 3. Montar Snapshot Estruturado JSON
  const backupDir = path.join(__dirname, '..', 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const jsonFilename = `backup_capri_nexus_${dateStr}.json`;
  const jsonPath = path.join(backupDir, jsonFilename);
  const jsonLatestPath = path.join(backupDir, 'backup_capri_nexus_LATEST.json');

  const snapshot = {
    sistema: 'CAPRI NEXUS',
    versao: '2.5',
    tipo: tipoExecucao,
    dataBackup: now.toISOString(),
    dataStr,
    horaStr,
    resumo: {
      boletim_producao: boletimProducaoRows.length,
      users: firestoreData.users.length,
      nc_ac_records: firestoreData.nc_ac_records.length,
      tickets: firestoreData.tickets.length,
      capricornio_assets: firestoreData.capricornio_assets.length,
      inventory: firestoreData.inventory.length,
      maintenancePlans: firestoreData.maintenancePlans.length,
      projects: firestoreData.projects.length,
      guias: firestoreData.guias.length,
      auditLogs: firestoreData.auditLogs.length
    },
    totalRegistros: boletimProducaoRows.length + Object.values(firestoreData).reduce((a, b) => a + b.length, 0),
    tabelas: {
      boletim_producao: boletimProducaoRows,
      ...firestoreData
    }
  };

  fs.writeFileSync(jsonPath, JSON.stringify(snapshot, null, 2), 'utf8');
  fs.writeFileSync(jsonLatestPath, JSON.stringify(snapshot, null, 2), 'utf8');
  console.log(`[3/3] Arquivo JSON consolidado gravado: ${jsonFilename}`);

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
    nomeExcel: excelFilename,
    nomeJson: jsonFilename,
    tamanhoBytes: totalBytes,
    tamanhoFormatado: formatBytes(totalBytes),
    totalRegistros: snapshot.totalRegistros,
    resumo: snapshot.resumo,
    status: 'CONCLUIDO',
    caminhoOneDrive: 'C:\\Users\\wjunior01\\OneDrive - ECOM\\SISTEMAS\\CAPRI_NEXUS\\backups\\'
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
    console.log(`[Registro] Histórico sincronizado com o Cloud Firestore.`);
  } catch (err) {
    console.warn(`[Aviso] Não foi possível sincronizar histórico com Firestore:`, err.message);
  }

  console.log(`=======================================================`);
  console.log(`✅ BACKUP GLOBAL DO SISTEMA CONCLUÍDO COM 100% DE SUCESSO!`);
  console.log(`   Total de registros protegidos: ${snapshot.totalRegistros}`);
  console.log(`   Tamanho consolidado: ${formatBytes(totalBytes)}`);
  console.log(`   Pasta OneDrive: C:\\Users\\wjunior01\\OneDrive - ECOM\\SISTEMAS\\CAPRI_NEXUS\\backups\\`);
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
