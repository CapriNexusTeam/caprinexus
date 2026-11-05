import { test, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Regressão: Criação de Usuário na Tela de Login com Pendência de Liberação pelo Administrador', () => {
  const loginViewPath = path.resolve('src/components/LoginView.tsx');
  const authContextPath = path.resolve('src/context/AuthContext.tsx');
  const appPath = path.resolve('src/App.tsx');
  const userManagementTabPath = path.resolve('src/components/admin/tabs/UserManagementTab.tsx');

  const loginContent = fs.readFileSync(loginViewPath, 'utf-8');
  const authContent = fs.readFileSync(authContextPath, 'utf-8');
  const appContent = fs.readFileSync(appPath, 'utf-8');
  const userTabContent = fs.readFileSync(userManagementTabPath, 'utf-8');

  it('1. Tela de login deve disponibilizar botão/opção para solicitar criação de usuário', () => {
    assert.match(loginContent, /Não possui usuário\?/);
    assert.match(loginContent, /Cadastrar/);
    assert.match(loginContent, /handleSwitchToRegister/);
  });

  it('2. Modo de cadastro deve conter campos para Nome Completo, Login, Senha e Confirmação', () => {
    assert.match(loginContent, /NOME COMPLETO/);
    assert.match(loginContent, /LOGIN DO USUÁRIO \*/);
    assert.match(loginContent, /CONFIRMAR SENHA \*/);
    assert.match(loginContent, /FINALIZAR CADASTRO/);
  });

  it('3. Cadastro deve acionar onRequestAccess e indicar pendência de liberação pelo administrador', () => {
    assert.match(loginContent, /onRequestAccess\(cleanUser,\s*newPassword/);
    assert.match(loginContent, /aguardando liberação pelos administradores/);
    assert.match(loginContent, /Gestão de Usuários/);
  });

  it('4. App.tsx deve repassar handleRequestAccess para LoginView', () => {
    assert.match(appContent, /onRequestAccess=\{handleRequestAccess\}/);
  });

  it('5. AuthContext deve registrar usuário com status pending e sem permissões até aprovação do admin', () => {
    assert.match(authContent, /status:\s*'pending'/);
    assert.match(authContent, /role:\s*'requester'/);
    assert.match(authContent, /permissions:\s*\{\}/);
  });

  it('6. LoginView não deve conter o caractere comercial "&" em textos visíveis (usar "e")', () => {
    assert.doesNotMatch(loginContent, /&amp;/);
    assert.doesNotMatch(loginContent, />[^<>{}]*\s&\s[^<>{}]*</);
  });

  it('7. Gestão de Usuários deve exibir solicitações pendentes com botão "Aprovar e Liberar"', () => {
    assert.match(userTabContent, /Solicitações Pendentes de Liberação/);
    assert.match(userTabContent, /Aprovar e Liberar/);
  });
});
