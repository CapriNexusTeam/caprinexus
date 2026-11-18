import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';

test('Autenticação — Auditoria, Auto-reparo e Sincronização de Filipe Zili de Almeida', async (t) => {
  const rootDir = process.cwd();

  await t.test('1. src/context/AuthContext.tsx — Auto-reparo de perfil ao autenticar no Auth sem documento correspondente', () => {
    const authPath = path.join(rootDir, 'src/context/AuthContext.tsx');
    const authContent = fs.readFileSync(authPath, 'utf8');

    // 1.1 Auto-reparo explícito documentado
    assert.match(
      authContent,
      /Auto-reparo ativado/,
      'AuthContext deve conter fluxo de auto-reparo ativado quando usuário existe no Auth sem users/{uid}'
    );

    // 1.2 Vinculação de sourceDocId e preservação de permissões existentes
    assert.match(
      authContent,
      /sourceDocId:\s*sourceDocId/,
      'Auto-reparo deve vincular sourceDocId ao perfil existente'
    );

    // 1.3 Mesclagem de permissões caso o documento aponte para sourceDocId primário
    assert.match(
      authContent,
      /if\s*\(docData\.sourceDocId\s*&&\s*docData\.sourceDocId\s*!==\s*fbUser\.uid\)/,
      'AuthContext deve mesclar permissões do sourceDocId primário quando logar por espelho'
    );

    // 1.4 Suporte a múltiplas senhas válidas (senha resetada 0000 e senha personalizada)
    assert.match(
      authContent,
      /savedPass\s*&&\s*\(pass\s*===\s*savedPass/,
      'AuthContext deve verificar compatibilidade contra savedPass'
    );
    assert.match(
      authContent,
      /savedSenha\s*&&\s*\(pass\s*===\s*savedSenha/,
      'AuthContext deve verificar compatibilidade contra savedSenha'
    );

    // 1.5 Tratamento explícito de contas inativas ou pendentes de aprovação
    assert.match(
      authContent,
      /Seu cadastro está inativo ou pendente de liberação pelo administrador\./,
      'AuthContext deve exibir mensagem específica quando conta estiver inativa ou pendente'
    );
  });

  await t.test('2. src/components/LoginView.tsx — Tratamento de status inativo e reset garantido de loading', () => {
    const loginViewPath = path.join(rootDir, 'src/components/LoginView.tsx');
    const loginViewContent = fs.readFileSync(loginViewPath, 'utf8');

    // 2.1 Mensagem de inativo / pendente
    assert.match(
      loginViewContent,
      /msg\.includes\(['"]inativo['"]\)\s*\|\|\s*msg\.includes\(['"]pendente['"]\)\s*\|\|\s*msg\.includes\(['"]aguardando liberação['"]\)/,
      'LoginView deve capturar explicitamente status inativo ou pendente'
    );
    assert.match(
      loginViewContent,
      /Seu cadastro está inativo ou pendente de liberação pelo administrador\./,
      'LoginView deve exibir a mensagem institucional padronizada para conta inativa/pendente'
    );

    // 2.2 Garantia do reset de loading no bloco finally
    assert.match(
      loginViewContent,
      /finally\s*\{[\s\S]*?setIsLoading\(false\)/,
      'LoginView deve sempre executar setIsLoading(false) no finally para impedir travamento'
    );
  });

  await t.test('3. src/services/firebaseService.ts e userAccessService.ts — Integridade e reset de credenciais', () => {
    const fbServicePath = path.join(rootDir, 'src/services/firebaseService.ts');
    const fbServiceContent = fs.readFileSync(fbServicePath, 'utf8');

    // 3.1 Correção de espelhos: sourceDocId === id é tratado como primário
    assert.match(
      fbServiceContent,
      /if\s*\(u\.sourceDocId\s*&&\s*u\.sourceDocId\s*!==\s*u\.id\)/,
      'firebaseService deve tratar documentos cujo sourceDocId === id como primários'
    );

    const userAccessPath = path.join(rootDir, 'src/services/userAccessService.ts');
    const userAccessContent = fs.readFileSync(userAccessPath, 'utf8');

    // 3.2 Reset de senha atualiza tanto password quanto senha
    assert.match(
      userAccessContent,
      /password:\s*DEFAULT_TEMPORARY_PASSWORD,\s*senha:\s*DEFAULT_TEMPORARY_PASSWORD/,
      'resetUserPasswordToDefault deve sincronizar ambos os campos password e senha'
    );
  });
});
