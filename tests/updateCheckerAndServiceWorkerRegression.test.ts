import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import { updateCheckerService } from '../src/services/updateCheckerService';
import { systemSyncService } from '../src/services/systemSyncService';
import { TALOS_BUILD_ID } from '../src/version';

describe('BLOCO A — Controle Manual de Atualização e Service Worker', () => {
  it('1. public/sw.js NUNCA deve chamar self.skipWaiting() dentro do evento install', () => {
    const swPath = path.resolve(__dirname, '../public/sw.js');
    const swContent = fs.readFileSync(swPath, 'utf8');

    // Extrai o bloco do listener de install
    const installMatch = swContent.match(/self\.addEventListener\(['"]install['"],\s*\(event\)\s*=>\s*\{([\s\S]*?)\}\);/);
    expect(installMatch).toBeTruthy();
    const installBody = installMatch![1];

    // O install NÃO pode conter skipWaiting
    expect(installBody.includes('self.skipWaiting()')).toBe(false);
    expect(installBody.includes('skipWaiting()')).toBe(false);

    // O listener de message DEVE escutar SKIP_WAITING
    const messageMatch = swContent.match(/self\.addEventListener\(['"]message['"],\s*\(event\)\s*=>\s*\{([\s\S]*?)\}\);/);
    expect(messageMatch).toBeTruthy();
    const messageBody = messageMatch![1];
    expect(messageBody.includes('SKIP_WAITING')).toBe(true);
    expect(messageBody.includes('self.skipWaiting()')).toBe(true);
  });

  it('2. updateCheckerService deve iniciar no estado SISTEMA_ATUALIZADO e não aplicar versão automaticamente', () => {
    expect(updateCheckerService.currentVersion).toBe(TALOS_BUILD_ID);
    // Se não detectou atualização, deve estar em SISTEMA_ATUALIZADO
    if (!updateCheckerService.isUpdateAvailable) {
      expect(updateCheckerService.state).toBe('SISTEMA_ATUALIZADO');
    }
  });

  it('3. triggerUpdate deve transicionar o estado para ATUALIZACAO_DISPONIVEL e notificar ouvintes', () => {
    let notifiedState = '';
    const unsubscribe = updateCheckerService.subscribe((status) => {
      notifiedState = status.state;
    });

    updateCheckerService.triggerUpdate({
      version: '2026.11.03-99',
      buildId: 'BUILD-TEST-99',
      buildTime: new Date().toISOString(),
      description: 'Build de teste'
    });

    expect(updateCheckerService.state).toBe('ATUALIZACAO_DISPONIVEL');
    expect(updateCheckerService.isUpdateAvailable).toBe(true);
    expect(updateCheckerService.availableVersion).toBe('BUILD-TEST-99');
    expect(notifiedState).toBe('ATUALIZACAO_DISPONIVEL');

    unsubscribe();
  });

  it('4. applyUpdateAndActivate deve respeitar confirmação de dados não salvos', async () => {
    let promptCalled = false;
    // Simula operador cancelando a atualização para salvar seu formulário
    await updateCheckerService.applyUpdateAndActivate({
      confirmUnsavedPrompt: async () => {
        promptCalled = true;
        return false; // Cancela
      }
    });

    expect(promptCalled).toBe(true);
    // Deve permanecer em ATUALIZACAO_DISPONIVEL sem descarregar a página
    expect(updateCheckerService.state).toBe('ATUALIZACAO_DISPONIVEL');
  });

  it('5. systemSyncService deve propagar atualizações de dados de runtime sem reload ou logout', async () => {
    let receivedType = '';
    let receivedPayload: any = null;

    const unsub = systemSyncService.subscribe((msg) => {
      receivedType = msg.type;
      receivedPayload = msg.payload;
    });

    await systemSyncService.publishSystemUpdate('PERMISSIONS', 'users', {
      userId: 'test_user_cross_device',
      allowedModules: ['welcome', 'nc_ac2'],
      specialCapabilities: []
    });

    expect(receivedType).toBe('PERMISSIONS');
    expect(receivedPayload).toBeTruthy();
    expect(receivedPayload.userId).toBe('test_user_cross_device');
    expect(receivedPayload.allowedModules).toContain('nc_ac2');

    unsub();
  });
});
