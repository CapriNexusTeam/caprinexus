// src/services/storageQuotaService.ts
/**
 * Serviço de Gerenciamento e Proteção de Cota de Armazenamento Local (localStorage)
 * 
 * Previne erros de 'QuotaExceededError' e 'FIRESTORE INTERNAL ASSERTION FAILED (ID: b615)'
 * causados pelo acúmulo de mutações de abas do Firestore, snapshots pesados e caches temporários.
 */

// Chaves protegidas que NUNCA devem ser removidas durante purgas automáticas
const PROTECTED_KEY_PREFIXES = [
  'talos_user_accounts',
  'talos_auth_user',
  'talos_active_since_',
  'capri_auth_',
  'capri_current_user',
  'talos_sidebar_pinned',
  'talos_fav_apps_',
  'talos_theme',
];

/**
 * Remove chaves descartáveis, logs técnicos, mutações órfãs do Firestore e snapshots
 * acumulados no localStorage sem afetar credenciais ou dados persistentes do usuário.
 */
export function purgeDisposableStorage(): { freedKeys: number; freedApproxBytes: number } {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { freedKeys: 0, freedApproxBytes: 0 };
  }

  let freedKeys = 0;
  let freedApproxBytes = 0;

  try {
    const keysToRemove: string[] = [];
    const len = window.localStorage.length;

    for (let i = 0; i < len; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;

      // Nunca mexer em chaves essenciais
      const isProtected = PROTECTED_KEY_PREFIXES.some(prefix => key.startsWith(prefix));
      if (isProtected) continue;

      // 1. Chaves de mutações transitórias do Firestore que ficaram órfãs/presas
      if (
        key.startsWith('firestore_mutations_') ||
        key.startsWith('firestore_clients_') ||
        key.startsWith('firestore_sequence_number_')
      ) {
        keysToRemove.push(key);
        continue;
      }

      // 2. Snapshots diários antigos de armazém (mantendo apenas o latest)
      if (key.startsWith('talos_warehouse_backup_') && key !== 'talos_warehouse_backup_latest_v3') {
        keysToRemove.push(key);
        continue;
      }

      // 3. Caches de previsão do tempo
      if (key.startsWith('talos_weather_forecast_')) {
        keysToRemove.push(key);
        continue;
      }

      // 4. Logs técnicos de OCR / scanner
      if (
        key === 'receipt_scanner_technical_logs_v1' ||
        key.startsWith('talos_technical_logs_') ||
        key.startsWith('talos_debug_')
      ) {
        keysToRemove.push(key);
        continue;
      }

      // 5. Caches de sincronização temporários
      if (key === 'talos_users_cache' || key === 'talos_session_history_cache') {
        keysToRemove.push(key);
        continue;
      }
    }

    // Executa a remoção
    keysToRemove.forEach((key) => {
      try {
        const val = window.localStorage.getItem(key);
        if (val) freedApproxBytes += (key.length + val.length) * 2;
        window.localStorage.removeItem(key);
        freedKeys++;
      } catch (_) {}
    });

    // Poda o histórico de backup do armazém se ainda estiver pesado
    const historyKey = 'talos_warehouse_backup_history_v3';
    const historyVal = window.localStorage.getItem(historyKey);
    if (historyVal && historyVal.length > 50000) {
      try {
        const parsed = JSON.parse(historyVal);
        if (Array.isArray(parsed) && parsed.length > 2) {
          const trimmed = parsed.slice(0, 2);
          window.localStorage.setItem(historyKey, JSON.stringify(trimmed));
        }
      } catch (_) {
        window.localStorage.removeItem(historyKey);
      }
    }

    console.info(`[StorageQuotaService] Purga concluída: ${freedKeys} chaves liberadas (~${Math.round(freedApproxBytes / 1024)} KB).`);
  } catch (e) {
    console.warn('[StorageQuotaService] Erro ao executar purga de storage:', e);
  }

  return { freedKeys, freedApproxBytes };
}

/**
 * Instala um guard transparente sobre Storage.prototype.setItem para interceptar
 * e resolver QuotaExceededError antes que derrube o Firestore ou a aplicação.
 */
export function installStorageQuotaGuard(): void {
  if (typeof window === 'undefined' || !window.Storage) return;

  const w = window as any;
  if (w.__CAPRI_STORAGE_QUOTA_GUARD_INSTALLED__) return;
  w.__CAPRI_STORAGE_QUOTA_GUARD_INSTALLED__ = true;

  const originalSetItem = window.Storage.prototype.setItem;

  window.Storage.prototype.setItem = function (key: string, value: string) {
    try {
      originalSetItem.call(this, key, value);
    } catch (err: any) {
      const isQuotaError =
        err?.name === 'QuotaExceededError' ||
        err?.code === 22 ||
        err?.number === -2147024882 ||
        String(err?.message || err).toLowerCase().includes('quota');

      if (isQuotaError) {
        console.warn(`[StorageQuotaGuard] Cota de armazenamento atingida ao gravar '${key}'. Executando liberação de espaço.`);
        purgeDisposableStorage();

        try {
          // Tenta novamente após a purga
          originalSetItem.call(this, key, value);
          return;
        } catch (retryErr: any) {
          // Se ainda falhar e for chave transitória (ex: mutação do Firestore entre abas, caches ou logs),
          // suprime o erro para evitar o crash fatal 'FIRESTORE INTERNAL ASSERTION FAILED'
          const isTransientKey =
            key.startsWith('firestore_') ||
            key.includes('cache') ||
            key.includes('backup') ||
            key.includes('forecast') ||
            key.includes('log');

          if (isTransientKey) {
            console.warn(`[StorageQuotaGuard] Gravação da chave transitória '${key}' suprimida com segurança para preservar a estabilidade da interface.`);
            return;
          }

          // Para outras chaves essenciais, propaga o erro para o chamador tratar
          throw retryErr;
        }
      }

      throw err;
    }
  };

  try {
    if (window.localStorage) {
      window.localStorage.setItem = window.Storage.prototype.setItem;
    }
  } catch (_) {}

  console.info('[StorageQuotaGuard] Guard de proteção contra QuotaExceededError instalado com sucesso.');
}

// Execução imediata no carregamento do módulo
installStorageQuotaGuard();

