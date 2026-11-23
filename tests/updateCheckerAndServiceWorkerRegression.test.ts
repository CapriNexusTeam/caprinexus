import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'fs';
import path from 'path';
import { updateCheckerService } from '../src/services/updateCheckerService';
import { systemSyncService } from '../src/services/systemSyncService';
import { TALOS_BUILD_ID } from '../src/version';

describe('BLOCO A — Atualização 100% Silenciosa e Automática do Service Worker', () => {
  it('1. public/sw.js DEVE chamar self.skipWaiting() dentro do evento install para atualização silenciosa', () => {
    const swPath = path.resolve(__dirname, '../public/sw.js');
    const swContent = fs.readFileSync(swPath, 'utf8');

    // Extrai o bloco do listener de install
    const installMatch = swContent.match(/self\.addEventListener\(['"]install['"],\s*\(event\)\s*=>\s*\{([\s\S]*?)\}\);/);
    expect(installMatch).toBeTruthy();
    const installBody = installMatch![1];

    // O install DEVE conter skipWaiting para ativação imediata em segundo plano
    expect(installBody.includes('self.skipWaiting()')).toBe(true);

    // O listener de activate DEVE executar clients.claim()
    const activateMatch = swContent.match(/self\.addEventListener\(['"]activate['"],\s*\(event\)\s*=>\s*\{([\s\S]*?)\}\);/);
    expect(activateMatch).toBeTruthy();
    const activateBody = activateMatch![1];
    expect(activateBody.includes('self.clients.claim()') || activateBody.includes('clients.claim()')).toBe(true);
  });

  it('2. updateCheckerService deve iniciar no estado SISTEMA_ATUALIZADO', () => {
    expect(updateCheckerService.currentVersion).toBe(TALOS_BUILD_ID);
    if (!updateCheckerService.isUpdateAvailable) {
      expect(updateCheckerService.state).toBe('SISTEMA_ATUALIZADO');
    }
  });

  it('3. updateCheckerService deve tratar detecção de nova versão de forma transparente', () => {
    let notifiedState = '';
    const unsubscribe = updateCheckerService.subscribe((status) => {
      notifiedState = status.state;
    });

    updateCheckerService.handleUpdateAvailable({
      version: '2026.11.23-99',
      buildId: 'BUILD-TEST-99',
      buildTime: new Date().toISOString(),
      description: 'Build de teste'
    });

    expect(updateCheckerService.isUpdateAvailable).toBe(true);
    expect(updateCheckerService.availableVersion).toBe('BUILD-TEST-99');

    unsubscribe();
  });

  it('4. updateCheckerService deve detectar interação com formulário para preservar dados do operador', () => {
    // isUserInteractingWithForm deve retornar boolean sem erros
    expect(typeof updateCheckerService.isUserInteractingWithForm()).toBe('boolean');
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
