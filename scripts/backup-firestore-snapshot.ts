// scripts/backup-firestore-snapshot.ts
// Script 100% somente leitura para exportar todas as coleções ativas do Firestore
// e baixar os anexos ativos de nc_ac2_evidencias/ para backups/firestore-snapshot-YYYY-MM-DD-HHmm.json.
// Uso: $env:FIREBASE_SERVICE_ACCOUNT_JSON='...'; npx tsx scripts/backup-firestore-snapshot.ts

import fs from 'node:fs';
import path from 'node:path';
import admin from 'firebase-admin';

export const FIRESTORE_COLLECTIONS_TO_BACKUP = [
  'almoxarifado_itens',
  'almoxarifado_movimentacoes',
  'almoxarifado_solicitacoes',
  'almoxarifado_config',
  'ordens_servico',
  'inventario_patrimonial',
  'setores_patrimoniais',
  'maintenance_plans',
  'system_config',
  'nc_ac2_records',
  'rebeneficio_guias',
  'rebeneficio_producao',
  'rebeneficio_logs',
  'rebeneficio_sugestoes',
  'rebeneficio_notificacoes',
  'rebeneficio_cadastros',
  'controle_goteiras',
  'pluviometro_registros',
  'controle_goteiras_logs',
  'controle_goteiras_sugestoes',
  'controle_goteiras_notificacoes',
  'projetos_pdca_counters',
  'consumo_glp',
  'absenteismo_registros',
  'absenteismo_ferias',
  'absenteismo_desligados',
  'horas_extras',
  'horas_extras_colaboradores',
  'horas_extras_sugestoes',
  'horas_extras_logs',
  'avaliacao_desempenho',
  'cafe_terceiros',
  'controle_lotes_balanca',
  'controle_lotes_sugestoes',
  'controle_lotes_logs',
  'paletizacao_sugestoes',
  'paletizacao_logs',
  'movimentacao_carga',
  'movimentacao_carga_tickets',
  'nuvem_ideias',
  'nuvem_ideias_sugestoes',
  'nuvem_ideias_logs',
  'audit_logs',
  'users',
  'tickets',
  'assets',
  'capricornio_assets'
] as const;

function formatTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`;
}

function initFirebaseAdmin() {
  if (admin.apps.length > 0) return admin.app();

  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  const credPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;

  if (rawJson) {
    const parsed = JSON.parse(rawJson);
    return admin.initializeApp({
      credential: admin.credential.cert(parsed),
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET || 'talos-capricornio-app.firebasestorage.app'
    });
  }

  if (credPath && fs.existsSync(credPath)) {
    const parsed = JSON.parse(fs.readFileSync(credPath, 'utf-8'));
    return admin.initializeApp({
      credential: admin.credential.cert(parsed),
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET || 'talos-capricornio-app.firebasestorage.app'
    });
  }

  throw new Error(
    'Credencial Firebase Admin ausente. Defina FIREBASE_SERVICE_ACCOUNT_JSON ou GOOGLE_APPLICATION_CREDENTIALS.'
  );
}

async function main() {
  initFirebaseAdmin();
  const firestore = admin.firestore();
  const bucket = admin.storage().bucket();

  const stamp = formatTimestamp(new Date());
  const backupsDir = path.resolve(process.cwd(), 'backups');
  const storageOutDir = path.join(backupsDir, `nc_ac2_evidencias-${stamp}`);
  fs.mkdirSync(backupsDir, { recursive: true });

  const collectionsData: Record<string, Array<{ id: string; data: Record<string, any> }>> = {};
  const counts: Record<string, number> = {};

  for (const colName of FIRESTORE_COLLECTIONS_TO_BACKUP) {
    const snap = await firestore.collection(colName).get();
    const docs = snap.docs.map(d => ({
      id: d.id,
      data: d.data() || {}
    }));
    collectionsData[colName] = docs;
    counts[colName] = docs.length;
  }

  // Exporta metadados e arquivos de nc_ac2_evidencias/ (somente leitura)
  const storageFiles: Array<{ name: string; localPath: string; contentType?: string; size?: string }> = [];
  try {
    const [files] = await bucket.getFiles({ prefix: 'nc_ac2_evidencias/' });
    if (files.length > 0) {
      fs.mkdirSync(storageOutDir, { recursive: true });
      for (const file of files) {
        if (file.name.endsWith('/')) continue;
        const safeRel = file.name.replace(/^nc_ac2_evidencias\//, '').replace(/[\\/:*?"<>|]/g, '_');
        const dest = path.join(storageOutDir, safeRel);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        await file.download({ destination: dest });
        storageFiles.push({
          name: file.name,
          localPath: dest,
          contentType: file.metadata?.contentType,
          size: String(file.metadata?.size || '')
        });
      }
    }
  } catch (err: any) {
    console.warn('[Backup Firestore] Aviso ao listar/baixar nc_ac2_evidencias/:', err?.message || err);
  }

  const outFile = path.join(backupsDir, `firestore-snapshot-${stamp}.json`);
  fs.writeFileSync(
    outFile,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        projectId: 'talos-capricornio-app',
        counts,
        storageFilesCount: storageFiles.length,
        storageFiles,
        collections: collectionsData
      },
      null,
      2
    ),
    'utf-8'
  );

  console.log(`[Backup Firestore] Snapshot salvo em: ${outFile}`);
  console.log('[Backup Firestore] Contagem por coleção:');
  for (const [col, total] of Object.entries(counts)) {
    console.log(`  - ${col}: ${total}`);
  }
  console.log(`  - storage (nc_ac2_evidencias/): ${storageFiles.length}`);
}

main().catch(err => {
  console.error('[Backup Firestore] Falha:', err?.message || err);
  process.exit(1);
});
