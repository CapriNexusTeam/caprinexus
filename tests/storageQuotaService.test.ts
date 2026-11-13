// tests/storageQuotaService.test.ts
import test from 'node:test';
import assert from 'node:assert';
import { purgeDisposableStorage, installStorageQuotaGuard } from '../src/services/storageQuotaService';

test('StorageQuotaService — Resiliência e Proteção contra QuotaExceededError', async (t) => {
  // Mock seguro de localStorage em ambiente node:test
  const storageMap = new Map<string, string>();
  
  const mockStorage: Storage = {
    length: 0,
    clear: () => {
      storageMap.clear();
      (mockStorage as any).length = 0;
    },
    getItem: (key: string) => storageMap.get(key) ?? null,
    key: (index: number) => Array.from(storageMap.keys())[index] ?? null,
    removeItem: (key: string) => {
      storageMap.delete(key);
      (mockStorage as any).length = storageMap.size;
    },
    setItem: (key: string, value: string) => {
      storageMap.set(key, value);
      (mockStorage as any).length = storageMap.size;
    }
  };

  (global as any).window = {
    localStorage: mockStorage,
    Storage: {
      prototype: mockStorage
    }
  };

  await t.test('1. Deve purgar mutações órfãs do Firestore e snapshots sem apagar credenciais', () => {
    // Popula storage com dados essenciais e lixo transitório
    mockStorage.setItem('talos_auth_user', JSON.stringify({ uid: '123', email: 'user@capri.com' }));
    mockStorage.setItem('talos_user_accounts', JSON.stringify([{ id: 'acc-1' }]));
    mockStorage.setItem('talos_sidebar_pinned', 'true');

    // Chaves transitórias que causaram estouro de cota
    mockStorage.setItem('firestore_mutations_firestore/[DEFAULT]/talos-capricornio-app/_3341_8Wdi9KyJznjQpXFOIrKACSWCyq0ez', 'large-mutations-data-'.repeat(100));
    mockStorage.setItem('firestore_clients_123', 'active');
    mockStorage.setItem('firestore_sequence_number_456', '999');
    mockStorage.setItem('talos_warehouse_backup_2026-11-10', '{"old": "snapshot"}');
    mockStorage.setItem('talos_warehouse_backup_2026-11-11', '{"old": "snapshot"}');
    mockStorage.setItem('talos_warehouse_backup_latest_v3', '{"latest": "keep"}');
    mockStorage.setItem('receipt_scanner_technical_logs_v1', '{"log": "debug"}');
    mockStorage.setItem('talos_weather_forecast_sp', '{"temp": 25}');

    assert.strictEqual(mockStorage.length, 11);

    const result = purgeDisposableStorage();

    assert.ok(result.freedKeys >= 7, 'Deve ter liberado pelo menos 7 chaves descartáveis');

    // Assegura preservação das credenciais e configs
    assert.ok(mockStorage.getItem('talos_auth_user'), 'Credencial de login deve ser preservada');
    assert.ok(mockStorage.getItem('talos_user_accounts'), 'Contas locais devem ser preservadas');
    assert.ok(mockStorage.getItem('talos_sidebar_pinned'), 'Configurações de UI devem ser preservadas');
    assert.ok(mockStorage.getItem('talos_warehouse_backup_latest_v3'), 'Backup latest deve ser preservado');

    // Assegura remoção das mutações do Firestore e lixo
    assert.strictEqual(mockStorage.getItem('firestore_mutations_firestore/[DEFAULT]/talos-capricornio-app/_3341_8Wdi9KyJznjQpXFOIrKACSWCyq0ez'), null);
    assert.strictEqual(mockStorage.getItem('talos_warehouse_backup_2026-11-10'), null);
    assert.strictEqual(mockStorage.getItem('receipt_scanner_technical_logs_v1'), null);
  });

  await t.test('2. Guard deve capturar QuotaExceededError e auto-recuperar gravando após purga', () => {
    let quotaThrown = false;
    const realSetItem = mockStorage.setItem;

    // Simula erro de quota na primeira tentativa
    mockStorage.setItem = function(key: string, value: string) {
      if (!quotaThrown && key === 'firestore_mutations_test') {
        quotaThrown = true;
        const err: any = new Error("Failed to execute 'setItem' on 'Storage': Setting the value exceeded the quota.");
        err.name = 'QuotaExceededError';
        err.code = 22;
        throw err;
      }
      return realSetItem.call(this, key, value);
    };

    installStorageQuotaGuard();

    // Tenta gravar mutação que inicialmente dispararia QuotaExceededError
    assert.doesNotThrow(() => {
      mockStorage.setItem('firestore_mutations_test', 'mutation-payload');
    }, 'Não deve quebrar com QuotaExceededError');
  });
});
