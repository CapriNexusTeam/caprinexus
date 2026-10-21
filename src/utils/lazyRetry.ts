import React from 'react';

/**
 * Utilitário resiliente para dynamic imports no React.
 * Se um chunk falhar ao carregar devido a um novo deploy (hash desatualizado na CDN do Vercel),
 * limpa os caches do navegador e força um reload transparente uma única vez.
 * Evita que o sistema quebre na tela de erro e garante que o usuário obtenha a versão mais recente.
 */
export function lazyRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  chunkName: string
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    const storageKey = `talos_chunk_retry_${chunkName}`;
    try {
      const rawModule: any = await factory();
      // Resiliência contra módulos exportados sem default direto ou empacotamento CJS/ESM misto
      const safeModule = (rawModule && rawModule.default) ? rawModule : { default: rawModule };
      // Sucesso: remove o marcador de retry desta tela
      try {
        sessionStorage.removeItem(storageKey);
      } catch (_) {}
      return safeModule;
    } catch (error: any) {
      const errorMessage = String(error?.message || error || '');
      const isChunkError =
        errorMessage.includes('Failed to fetch dynamically imported module') ||
        errorMessage.includes('Importing a module script failed') ||
        errorMessage.includes('error loading dynamically imported module') ||
        errorMessage.includes('Loading chunk') ||
        error?.name === 'ChunkLoadError';

      let hasRetried = false;
      try {
        hasRetried = Boolean(sessionStorage.getItem(storageKey));
      } catch (_) {}

      if (isChunkError && !hasRetried) {
        console.warn(`[lazyRetry] Chunk desatualizado detectado para ${chunkName}. Limpando cache e recarregando sistema...`);
        try {
          sessionStorage.setItem(storageKey, 'true');
        } catch (_) {}

        // Tenta purgar caches do Service Worker / CacheStorage antes de recarregar
        if (typeof window !== 'undefined' && 'caches' in window) {
          try {
            const keys = await caches.keys();
            await Promise.all(keys.map((k) => caches.delete(k)));
          } catch (_) {}
        }

        // Força reload com bypass de cache
        window.location.reload();

        // Retorna uma Promise pendente para manter o Suspense ativo enquanto a página recarrega
        return new Promise(() => {});
      }

      // Se já tentou uma vez (ex: usuário completamente offline), limpa o marcador e propaga para o ErrorBoundary
      try {
        sessionStorage.removeItem(storageKey);
      } catch (_) {}
      throw error;
    }
  });
}
