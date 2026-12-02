// src/shared/services/httpClient.ts
// Cliente HTTP base centralizado para chamadas autenticadas às rotas /api/* da Vercel.

export function getApiSessionHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    if (typeof window !== 'undefined') {
      const sessionToken = localStorage.getItem('capri_session_token_v1');
      if (sessionToken) {
        headers['Authorization'] = `Bearer ${sessionToken}`;
      }
      const rawUser = localStorage.getItem('talos_auth_user_v2');
      if (rawUser) {
        const parsed = JSON.parse(rawUser);
        headers['X-Capri-User'] = encodeURIComponent(JSON.stringify({
          id: parsed?.id || '',
          username: parsed?.username || '',
          email: parsed?.email || '',
          role: parsed?.role || '',
          isMaster: Boolean(parsed?.isMaster),
          permissions: parsed?.permissions || {},
          allowedModules: Array.isArray(parsed?.allowedModules) ? parsed.allowedModules : []
        }));
      }
    }
  } catch (_) {}
  return headers;
}

export async function apiPost<T = any>(url: string, body: Record<string, any>): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: getApiSessionHeaders(),
    body: JSON.stringify(body)
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error || `Erro HTTP ${res.status} em ${url}`);
  }
  return json as T;
}

export async function apiGet<T = any>(url: string): Promise<T> {
  const res = await fetch(url, {
    method: 'GET',
    cache: 'no-store',
    headers: getApiSessionHeaders()
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json?.error || `Erro HTTP ${res.status} em ${url}`);
  }
  return json as T;
}
