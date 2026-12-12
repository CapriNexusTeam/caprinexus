import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(rootDir, relPath), 'utf8');
}

test('API endpoints usam parseRequestJsonBody e retornam HTTP 400 para JSON malformado', () => {
  const apiFiles = [
    'api/turso.ts',
    'api/users.ts',
    'api/despesas-viagem.ts',
    'api/rdv.ts',
    'api/user-access.ts',
    'api/ocr.ts'
  ];

  for (const file of apiFiles) {
    const src = readProjectFile(file);
    assert.match(src, /parseRequestJsonBody/, `${file} deve utilizar parseRequestJsonBody`);
    assert.match(src, /res\.status\(400\)\.json\(\{\s*error:\s*bodyResult\.error\s*\}\)/, `${file} deve retornar HTTP 400 para payload JSON inválido`);
  }
});

test('authMiddleware carrega specialCapabilities e aceita fallback body.user validado no banco', () => {
  const src = readProjectFile('api/_lib/authMiddleware.ts');
  assert.match(src, /specialCapabilities:\s*string\[\];/, 'AuthenticatedServerUser deve expor specialCapabilities');
  assert.match(src, /body\?\.userContext\s*\|\|\s*body\?\.actor\s*\|\|\s*body\?\.user/, 'extractCallerIdentity deve aceitar fallback body.user');
  assert.match(src, /export function parseRequestJsonBody/, 'authMiddleware deve exportar parseRequestJsonBody');
});

test('api/turso.ts retorna 403 em DDL destrutiva em batch e 400 para tabela inválida', () => {
  const src = readProjectFile('api/turso.ts');
  assert.match(src, /if\s*\(hasDestructiveDdl\)\s*\{\s*return res\.status\(403\)/, 'DDL destrutiva em batch deve retornar HTTP 403');
  assert.match(src, /if\s*\(!safeTable\)\s*return res\.status\(400\)/, 'safeTable vazio deve retornar HTTP 400');
});

test('api/ocr.ts protege formatStandardizedPayload contra entrada nula ou não-objeto', () => {
  const src = readProjectFile('api/ocr.ts');
  assert.match(src, /const safeRaw = raw && typeof raw === 'object' && !Array\.isArray\(raw\) \? raw : \{\};/);
});

test('Chamadas front-end para /api/rdv e /api/ocr enviam headers de sessão autenticada', () => {
  const rdvService = readProjectFile('src/components/rdv/services/rdvService.ts');
  assert.match(rdvService, /import \{ getApiSessionHeaders \} from '\.\.\/\.\.\/\.\.\/shared\/services\/httpClient';/);
  assert.doesNotMatch(rdvService, /fetch\(['"]\/api\/rdv['"]\)/, 'fetch(/api/rdv) não pode omitir headers de sessão');
  assert.doesNotMatch(rdvService, /fetch\(['"]\/api\/rdv\?action=stats['"]\)/, 'fetch(/api/rdv?action=stats) não pode omitir headers de sessão');

  const rdvModal = readProjectFile('src/components/rdv/modals/RdvDiagnosticModal.tsx');
  assert.match(rdvModal, /headers:\s*getApiSessionHeaders\(\)/, 'RdvDiagnosticModal deve enviar getApiSessionHeaders()');

  const receiptScanner = readProjectFile('src/components/despesasViagem/services/receiptScanner.ts');
  assert.match(receiptScanner, /import \{ getApiSessionHeaders \} from '\.\.\/\.\.\/\.\.\/shared\/services\/httpClient';/);
  const ocrFetchHeadersMatches = receiptScanner.match(/headers:\s*getApiSessionHeaders\(\)/g) || [];
  assert.ok(ocrFetchHeadersMatches.length >= 2, 'receiptScanner deve enviar getApiSessionHeaders() em ambas as chamadas /api/ocr');
});

test('saveUserFavoritesToTurso preserva avatar_config usando ON CONFLICT DO UPDATE', () => {
  const tursoService = readProjectFile('src/services/tursoService.ts');
  assert.match(
    tursoService,
    /INSERT INTO user_preferences \(user_email, favorites, updated_at\)[\s\S]*ON CONFLICT\(user_email\) DO UPDATE SET\s*favorites = excluded\.favorites,\s*updated_at = excluded\.updated_at/
  );
  assert.doesNotMatch(
    tursoService,
    /INSERT OR REPLACE INTO user_preferences \(user_email, favorites, updated_at\)/
  );
});
