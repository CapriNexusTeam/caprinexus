import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('1. Service Worker: skipWaiting() no install e clients.claim() no activate para atualização silenciosa', () => {
  const swPath = path.resolve(process.cwd(), 'public/sw.js');
  const swContent = fs.readFileSync(swPath, 'utf-8');

  // Confirma skipWaiting no evento install
  assert.ok(swContent.includes('self.skipWaiting()'), 'public/sw.js deve chamar self.skipWaiting()');
  const installBlock = swContent.slice(swContent.indexOf("self.addEventListener('install'"));
  assert.ok(installBlock.includes('self.skipWaiting()'), 'self.skipWaiting() deve estar presente no handler de install');

  // Confirma clients.claim no evento activate
  assert.ok(swContent.includes('self.clients.claim()'), 'public/sw.js deve chamar self.clients.claim()');
});

test('2. UpdateNotificationPopup: 100% silencioso e invisível (retorna null sem UI manual)', () => {
  const popupPath = path.resolve(process.cwd(), 'src/components/UpdateNotificationPopup.tsx');
  const popupContent = fs.readFileSync(popupPath, 'utf-8');

  // Não deve conter textos de botões manuais ou avisos visuais
  assert.ok(!popupContent.includes('Nova Versão do Sistema Disponível'), 'Não deve exibir banner de nova versão');
  assert.ok(!popupContent.includes('Clique em Atualizar'), 'Não deve exibir chamada para clique manual');
  assert.ok(!popupContent.includes('Alterações não salvas detectadas'), 'Não deve renderizar modal bloqueante');
  assert.ok(popupContent.includes('return null;'), 'Componente deve retornar null');
  assert.ok(popupContent.includes('updateCheckerService.onNavigationChange()'), 'Deve acionar atualização automática na troca de rota');
});

test('3. UpdateCheckerService: aplicação automática e silenciosa sem alertas manuais', () => {
  const servicePath = path.resolve(process.cwd(), 'src/services/updateCheckerService.ts');
  const serviceContent = fs.readFileSync(servicePath, 'utf-8');

  assert.ok(serviceContent.includes('applyUpdateSilently'), 'updateCheckerService deve possuir método applyUpdateSilently');
  assert.ok(serviceContent.includes('isUserInteractingWithForm'), 'Deve verificar se o usuário está preenchendo formulários para evitar perda de dados');
  assert.ok(serviceContent.includes('onNavigationChange'), 'Deve tratar navegação de rota para atualização transparente');
});

test('4. ErrorBoundary: tratamento de chunk desatualizado sem botões manuais', () => {
  const ebPath = path.resolve(process.cwd(), 'src/components/ErrorBoundary.tsx');
  const ebContent = fs.readFileSync(ebPath, 'utf-8');

  assert.ok(!ebContent.includes('Atualizar Sistema Agora'), 'ErrorBoundary não deve exibir botão manual Atualizar Sistema Agora');
  assert.ok(ebContent.includes('Sincronizando atualização do sistema...'), 'ErrorBoundary deve renderizar estado sutil de sincronização');
});

test('5. main.tsx: Service Worker controllerchange com atualização segura sem interromper digitação', () => {
  const mainPath = path.resolve(process.cwd(), 'src/main.tsx');
  const mainContent = fs.readFileSync(mainPath, 'utf-8');

  assert.ok(mainContent.includes('isTyping'), 'main.tsx deve verificar se usuário está digitando antes de recarregar');
  assert.ok(mainContent.includes('controllerchange'), 'main.tsx deve ouvir controllerchange');
});
