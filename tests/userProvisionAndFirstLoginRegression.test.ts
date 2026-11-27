import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';

test('Validação de Cadastro e Primeiro Login de Usuários (Caprinexus)', async (t) => {
  const rootDir = process.cwd();

  await t.test('1. userAccessService.ts — Senha provisória padronizada para 6 dígitos e provisionamento Auth', () => {
    const servicePath = path.join(rootDir, 'src/services/userAccessService.ts');
    const content = fs.readFileSync(servicePath, 'utf8');

    // 1.1 DEFAULT_TEMPORARY_PASSWORD deve ser '000000'
    assert.match(
      content,
      /export\s+const\s+DEFAULT_TEMPORARY_PASSWORD\s*=\s*['"]000000['"]/,
      'DEFAULT_TEMPORARY_PASSWORD deve ser 000000 (mínimo 6 dígitos)'
    );

    // 1.2 Função provisionFirebaseAuthUser exportada
    assert.match(
      content,
      /export\s+async\s+function\s+provisionFirebaseAuthUser\(/,
      'userAccessService deve exportar a função provisionFirebaseAuthUser'
    );

    // 1.3 Instância secundária temporária para não deslogar admin
    assert.match(
      content,
      /firebase\.initializeApp\(firebaseConfig,\s*tempAppName\)/,
      'provisionFirebaseAuthUser deve usar instância secundária temporária'
    );

    // 1.4 createNewUserAccount deve chamar provisionFirebaseAuthUser
    assert.match(
      content,
      /await\s+provisionFirebaseAuthUser\(generatedEmail,\s*DEFAULT_TEMPORARY_PASSWORD\)/,
      'createNewUserAccount deve provisionar no Firebase Auth'
    );

    // 1.5 resetUserPasswordToDefault deve usar 000000
    assert.match(
      content,
      /resetUserPasswordToDefault[\s\S]*?password:\s*DEFAULT_TEMPORARY_PASSWORD/,
      'resetUserPasswordToDefault deve atribuir DEFAULT_TEMPORARY_PASSWORD'
    );
  });

  await t.test('2. Modais Administrativos — Validação de senha mínima de 6 dígitos', () => {
    const createModalPath = path.join(rootDir, 'src/components/admin/components/UserCreateModal.tsx');
    const createContent = fs.readFileSync(createModalPath, 'utf8');

    assert.match(
      createContent,
      /000000/,
      'UserCreateModal deve indicar a senha provisória padrão 000000'
    );

    const editModalPath = path.join(rootDir, 'src/components/admin/components/UserEditModal.tsx');
    const editContent = fs.readFileSync(editModalPath, 'utf8');

    assert.match(
      editContent,
      /placeholder=\{user\s*\?\s*['"]••••••••['"]\s*:\s*['"]Mínimo 6 caracteres, ex: 000000['"]\}/,
      'UserEditModal deve ter placeholder indicando mínimo 6 caracteres'
    );

    assert.match(
      editContent,
      /Definir "000000"/,
      'UserEditModal deve conter botão para definir 000000'
    );
  });

  await t.test('3. firestore.rules — Consulta de existência no login permitida mantendo RBAC blindado', () => {
    const rulesPath = path.join(rootDir, 'firestore.rules');
    const content = fs.readFileSync(rulesPath, 'utf8');

    assert.match(
      content,
      /match\s+\/users\/\{userId\}\s*\{[\s\S]*?allow\s+read:\s*if\s+true;/,
      'firestore.rules deve permitir leitura de users para resolução de login'
    );

    assert.match(
      content,
      /allow\s+create:\s*if\s+isAdmin\(\)\s*\|\|\s*isValidInitialUserProfile\(userId\);/,
      'firestore.rules deve manter criação restrita a admin ou perfil inicial seguro'
    );

    assert.match(
      content,
      /allow\s+delete:\s*if\s+isAdmin\(\)/,
      'firestore.rules deve manter exclusão restrita a administradores'
    );
  });

  await t.test('4. AuthContext.tsx — Auto-provisionamento no primeiro login e separação de mensagens', () => {
    const authPath = path.join(rootDir, 'src/context/AuthContext.tsx');
    const content = fs.readFileSync(authPath, 'utf8');

    // 4.1 syncFirebaseAuthSession normaliza senha temporária e auto-provisiona
    assert.match(
      content,
      /normalizedPass\.length\s*>=\s*6\s*\?\s*normalizedPass\s*:\s*['"]000000['"]/,
      'syncFirebaseAuthSession deve auto-provisionar com senha normalizada'
    );

    // 4.2 Suporte a senhas de 6 dígitos e temporárias legadas
    assert.match(
      content,
      /pass === '000' \|\| pass === '0000' \|\| pass === '000000'/,
      'handleLogin deve aceitar 000, 0000 e 000000 para perfis temporários'
    );

    // 4.3 Erro "Usuário não cadastrado" apenas quando não existir no banco
    assert.match(
      content,
      /Usuário não cadastrado\. Entre em contato com o administrador\./,
      'AuthContext deve conter mensagem oficial de usuário não cadastrado'
    );
  });

  await t.test('5. LoginView.tsx — Link para solicitar criação de usuário e validação de 6 caracteres', () => {
    const loginViewPath = path.join(rootDir, 'src/components/LoginView.tsx');
    const content = fs.readFileSync(loginViewPath, 'utf8');

    assert.match(
      content,
      /Deseja solicitar a criação do seu usuário agora\?/,
      'LoginView deve exibir o link para alternar para criação de usuário'
    );

    assert.match(
      content,
      /newPassword\.length\s*<\s*6/,
      'LoginView deve validar senha com no mínimo 6 caracteres'
    );
  });
});
