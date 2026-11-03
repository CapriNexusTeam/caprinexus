// public/sw.js - Service Worker oficial do CAPRI NEXUS PWA

const CACHE_VERSION = '2026.11.03-04';
const CACHE_NAME = `caprinexus-pwa-v${CACHE_VERSION}`;

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.ico',
  '/favicon-32x32.png',
  '/talos-logo.png',
  '/talos-logo-192.png',
  '/talos-logo-512.png',
  '/talos-logo-maskable.png',
  '/apple-touch-icon.png',
  '/talos-favicon.jpg'
];

// Instalação do Service Worker com pré-cache dos assets essenciais
// REGRA DO SISTEMA: Jamais chamar skipWaiting() automaticamente durante a instalação!
// O novo Service Worker deve permanecer em estado WAITING até confirmação explícita
// do operador através do botão ATUALIZAR.
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('[SW] Falha ao pré-carregar recursos essenciais:', err);
      });
    })
  );
});

// Ativação: expurga compulsoriamente quaisquer versões antigas de cache (ex: talos-pwa-v1)
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => {
          console.log('[SW] Purgando cache legado obsoleto:', key);
          return caches.delete(key);
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Ativação explícita disparada exclusivamente sob comando do botão ATUALIZAR
self.addEventListener('message', (event) => {
  if (event.data && (event.data.type === 'SKIP_WAITING' || event.data === 'SKIP_WAITING')) {
    console.log('[SW] Comando SKIP_WAITING explícito recebido do operador.');
    self.skipWaiting();
  }
});

// Interceptação inteligente de requisições
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. Não interceptar chamadas de desenvolvimento, rede local, checagem de versão, Firebase, Turso Cloud DB ou APIs externas
  if (
    url.hostname === 'localhost' ||
    url.hostname === '127.0.0.1' ||
    url.hostname.startsWith('10.') ||
    url.hostname.startsWith('192.168.') ||
    url.hostname.startsWith('172.') ||
    url.port === '3000' ||
    url.pathname.startsWith('/version.json') ||
    url.pathname.startsWith('/@vite') ||
    url.pathname.startsWith('/@fs') ||
    url.pathname.startsWith('/@id') ||
    url.pathname.startsWith('/src/') ||
    url.hostname.includes('turso.io') ||
    url.origin.includes('turso.io') ||
    url.origin.includes('firestore.googleapis.com') ||
    url.origin.includes('identitytoolkit.googleapis.com') ||
    url.origin.includes('firebaseinstallations.googleapis.com') ||
    url.origin.includes('firebasestorage.googleapis.com') ||
    url.origin.includes('cdn.tailwindcss.com') ||
    url.origin.includes('aistudiocdn.com')
  ) {
    return;
  }

  // 2. Apenas métodos GET são elegíveis para cache
  if (event.request.method !== 'GET') {
    return;
  }

  // 3. Para navegações HTML / rotas SPA: Network-First com timeout de 3s para fallback de cache
  if (event.request.mode === 'navigate') {
    event.respondWith(
      new Promise((resolve) => {
        const timeoutId = setTimeout(() => {
          caches.match('/index.html').then((cached) => {
            if (cached) resolve(cached);
          });
        }, 3000);

        fetch(event.request)
          .then((networkResponse) => {
            clearTimeout(timeoutId);
            if (networkResponse && networkResponse.status === 200) {
              const copy = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
            }
            resolve(networkResponse);
          })
          .catch(() => {
            clearTimeout(timeoutId);
            caches.match('/index.html').then((cached) => {
              resolve(cached || caches.match('/'));
            });
          });
      })
    );
    return;
  }

  // 4. Para assets estáticos locais: Stale-While-Revalidate
  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname.endsWith('.jpg') ||
    url.pathname.endsWith('.png') ||
    url.pathname.endsWith('.svg') ||
    url.pathname.endsWith('.css') ||
    url.pathname.endsWith('.js')
  ) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        const fetchPromise = fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        }).catch(() => null);

        // Retorna o cache imediatamente se houver, enquanto atualiza em segundo plano (SWR)
        return cachedResponse || fetchPromise;
      })
    );
  }
});

// --- RECEBIMENTO DE NOTIFICAÇÕES WEB PUSH ---
self.addEventListener('push', (event) => {
  let notificationData = {
    title: 'Caprinexus • Notificação',
    body: 'Você recebeu uma nova atualização no sistema.',
    icon: '/talos-favicon.jpg',
    badge: '/talos-favicon.jpg',
    data: {
      url: '/#/dashboard'
    }
  };

  if (event.data) {
    try {
      const payload = event.data.json();
      notificationData = {
        ...notificationData,
        title: payload.title || notificationData.title,
        body: payload.body || payload.message || notificationData.body,
        data: payload.data || { url: payload.url || '/#/dashboard' }
      };
    } catch (e) {
      notificationData.body = event.data.text();
    }
  }

  const options = {
    body: notificationData.body,
    icon: notificationData.icon,
    badge: notificationData.badge,
    vibrate: [100, 50, 100],
    data: notificationData.data,
    actions: [
      { action: 'open', title: 'Abrir no Caprinexus' }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(notificationData.title, options)
  );
});

// --- CLIQUE NA NOTIFICAÇÃO ---
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const targetUrl = event.notification.data?.url || '/#/dashboard';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // Se já existe uma janela aberta, foca nela e navega
      for (let client of windowClients) {
        if (client.url && 'focus' in client) {
          client.navigate(targetUrl);
          return client.focus();
        }
      }
      // Se não, abre uma nova janela
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
