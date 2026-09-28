const fs = require('fs');
const path = require('path');
const { createClient } = require('@libsql/client');
const XLSX = require('xlsx');

const TURSO_URL = 'libsql://capri-nexus-db-wilianjcr.aws-us-east-1.turso.io';
const TURSO_TOKEN = 'eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9.eyJhIjoicnciLCJpYXQiOjE3OTA1OTg2NDUsImlkIjoiMDFhMGU3ZmQtM2IwMS03ZTAyLTk5YzQtZmUxZmU5M2FjNmE4Iiwia2lkIjoiOEJCeTk2QkpSUll1bjVtbFY2V0NWNGwydFlsV0xWTDJJNjBweng3SkdoZyIsInJpZCI6IjI4YzJiMmVjLTJkY2MtNDIzNy1hYjAzLTg1NGRjZjdmNjgxNyJ9.dAZSe7nsqnHog2iMV9d-XfHFSO0AtsbicmwXjZbFGIYUN-L_f9BcWeA_N46IhKMvzzDJWlwJ21penMtrAQgJBQ';

async function runDailyBackup() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const dateStr = `${yyyy}-${mm}-${dd}`;
  const timestamp = now.toISOString().replace(/[:.]/g, '-');

  console.log(`[Backup Capri Nexus] Iniciando backup diário em ${dateStr}...`);

  const client = createClient({
    url: TURSO_URL,
    authToken: TURSO_TOKEN
  });

  const res = await client.execute('SELECT * FROM boletim_producao ORDER BY data DESC, id ASC;');
  console.log(`[Backup Capri Nexus] Extraídos ${res.rows.length} registros do Turso.`);

  const backupDir = path.join(__dirname, '..', 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  // 1. Salvar JSON Completo para Restauração
  const jsonFilename = `backup_capri_nexus_${dateStr}.json`;
  const jsonPath = path.join(backupDir, jsonFilename);
  const jsonLatestPath = path.join(backupDir, 'backup_capri_nexus_LATEST.json');

  const snapshot = {
    sistema: 'CAPRI NEXUS',
    versao: '2.0',
    dataBackup: now.toISOString(),
    totalRegistros: res.rows.length,
    tabela: 'boletim_producao',
    registros: res.rows
  };

  fs.writeFileSync(jsonPath, JSON.stringify(snapshot, null, 2), 'utf8');
  fs.writeFileSync(jsonLatestPath, JSON.stringify(snapshot, null, 2), 'utf8');
  console.log(`[Backup Capri Nexus] Arquivo JSON salvo com sucesso: ${jsonPath}`);

  // 2. Salvar Planilha Excel Oficial
  const excelRows = res.rows.map(r => ({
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
    'Observações / Detalhes': r.detalhes || '',
    'Atualizado Em': r.updatedAt || ''
  }));

  const worksheet = XLSX.utils.json_to_sheet(excelRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Boletim Producao');

  const excelFilename = `backup_capri_nexus_${dateStr}.xlsx`;
  const excelPath = path.join(backupDir, excelFilename);
  const excelLatestPath = path.join(backupDir, 'backup_capri_nexus_LATEST.xlsx');

  XLSX.writeFile(workbook, excelPath);
  XLSX.writeFile(workbook, excelLatestPath);
  console.log(`[Backup Capri Nexus] Planilha Excel salva com sucesso: ${excelPath}`);

  console.log(`[Backup Capri Nexus] ✅ Backup diário concluído com 100% de sucesso na pasta do OneDrive!`);
}

runDailyBackup().catch(err => {
  console.error('[Backup Capri Nexus] Erro ao realizar backup diário:', err);
  process.exit(1);
});
