import { test } from 'node:test';
import assert from 'node:assert';
import fs from 'fs';
import path from 'path';

test('Autenticação e Login — Separação Rigorosa de Erros, Timeout e Normalização de Usuário', async (t) => {
  const rootDir = process.cwd();

  await t.test('1. src/components/LoginView.tsx — Normalização, Timeout de 12s e Feedback de 4s', () => {
    const filePath = path.join(rootDir, 'src/components/LoginView.tsx');
    const content = fs.readFileSync(filePath, 'utf8');

    // 1.1 Normalização automática com .trim().toLowerCase()
    assert.match(
      content,
      /cleanUser\s*=\s*identifier\.trim\(\)\.toLowerCase\(\)/,
      'LoginView deve normalizar o usuário com .trim().toLowerCase()'
    );

    // 1.2 Input com toLowerCase no onChange
    assert.match(
      content,
      /onChange=\{e\s*=>\s*setIdentifier\(e\.target\.value\.toLowerCase\(\)\)\}/,
      'Campo Usuário deve normalizar letras maiúsculas para minúsculas automaticamente'
    );

    // 1.3 Timeout explícito de 12 segundos via Promise.race
    assert.match(
      content,
      /setTimeout\(\(\)\s*=>\s*\{[\s\S]*?TIMEOUT_EXCEEDED[\s\S]*?12000\)/,
      'LoginView deve implementar timeout de 12000ms (12 segundos) na chamada de login'
    );

    // 1.4 Feedback discreto após 4 segundos
    assert.match(
      content,
      /setTimeout\(\(\)\s*=>\s*\{[\s\S]*?setIsSlowConnection\(true\)[\s\S]*?4000\)/,
      'LoginView deve ativar feedback visual após 4 segundos'
    );
    assert.match(
      content,
      /Conectando ao servidor, aguarde\.\.\./,
      'LoginView deve exibir o texto "Conectando ao servidor, aguarde..." durante conexão lenta'
    );

    // 1.5 Tratamento de erro de timeout / servidor
    assert.match(
      content,
      /O servidor demorou para responder\. Verifique sua conexão e tente novamente\./,
      'LoginView deve exibir mensagem amigável em caso de timeout ou erro de rede'
    );

    // 1.6 Respeito ao estado de loading no finally
    assert.match(
      content,
      /finally\s*\{[\s\S]*?setIsSlowConnection\(false\)[\s\S]*?setIsLoading\(false\)/,
      'LoginView deve garantir que isLoading e isSlowConnection sejam resetados no bloco finally'
    );

    // 1.7 Exibição da ação de solicitar criação exclusivamente para "não cadastrado"
    assert.match(
      content,
      /errorMessage\.toLowerCase\(\)\.includes\(['"]não cadastrado['"]\)/,
      'Ação "Deseja solicitar a criação do seu usuário agora?" deve aparecer exclusivamente quando for não cadastrado'
    );
  });

  await t.test('2. src/context/AuthContext.tsx — Separação Rigorosa entre Senha Inválida, Timeout e Não Cadastrado', () => {
    const authPath = path.join(rootDir, 'src/context/AuthContext.tsx');
    const authContent = fs.readFileSync(authPath, 'utf8');

    // 2.1 Mensagem oficial quando senha incorreta
    assert.match(
      authContent,
      /throw new Error\(['"]Usuário ou senha inválidos\.['"]\)/,
      'AuthContext deve lançar "Usuário ou senha inválidos." em caso de divergência de senha'
    );

    // 2.2 Flag e captura de erro de rede / timeout
    assert.match(
      authContent,
      /hadNetworkOrServerFailure/,
      'AuthContext deve rastrear falhas de conexão/rede para não rotular erroneamente como não cadastrado'
    );
    assert.match(
      authContent,
      /auth\/network-request-failed/,
      'AuthContext deve interceptar erro de rede do Firebase Auth'
    );

    // 2.3 Mensagem de servidor demorou em falha de conexão sem conta local
    assert.match(
      authContent,
      /if\s*\(hadNetworkOrServerFailure\)\s*\{\s*throw new Error\(['"]O servidor demorou para responder\. Verifique sua conexão e tente novamente\.['"]\);/,
      'AuthContext deve lançar erro de timeout/conexão quando houver falha de rede'
    );

    // 2.4 Credencial incorreta nunca vira "não cadastrado"
    assert.match(
      authContent,
      /if\s*\(wrongPasswordDetected\s*\|\|\s*foundExistingUserInDbOrAuth\)\s*\{\s*throw new Error\(['"]Usuário ou senha inválidos\.['"]\);/,
      'AuthContext deve manter "Usuário ou senha inválidos." quando o usuário existe ou credencial foi rejeitada'
    );

    // 2.5 "Usuário não cadastrado" exclusivamente no final limpo
    assert.match(
      authContent,
      /throw new Error\(['"]Usuário não cadastrado\. Entre em contato com o administrador\.['"]\);/,
      'AuthContext deve reservar "Usuário não cadastrado" exclusivamente quando não houve erro de conexão'
    );

    // 2.6 Otimização com limit(1) no Firestore
    assert.match(
      authContent,
      /\.where\(['"]username['"],\s*['"]==['"],\s*cleanId\)\s*\.limit\(1\)/,
      'AuthContext deve consultar username com limit(1) de alta performance'
    );
  });
});
