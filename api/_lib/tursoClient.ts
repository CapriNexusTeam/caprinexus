// api/_lib/tursoClient.ts
// Conexão única e centralizada com o Turso libSQL no ambiente serverless da Vercel (sem DDL em runtime).

import { createClient, type Client } from '@libsql/client/web';

export function getServerTursoConfig(): { url: string; authToken: string } | null {
  const rawUrl =
    process.env.TURSO_DATABASE_URL ||
    process.env.NEW_TURSO_DATABASE_URL ||
    process.env.VITE_TURSO_DATABASE_URL ||
    '';
  const authToken =
    process.env.TURSO_AUTH_TOKEN ||
    process.env.NEW_TURSO_AUTH_TOKEN ||
    process.env.VITE_TURSO_AUTH_TOKEN ||
    '';

  if (!rawUrl || !authToken) return null;
  return {
    url: String(rawUrl).replace('libsql://', 'https://'),
    authToken
  };
}

let sharedClient: Client | null = null;

export function getSharedTursoClient(): Client | null {
  if (sharedClient) return sharedClient;
  const cfg = getServerTursoConfig();
  if (!cfg) return null;
  sharedClient = createClient({ url: cfg.url, authToken: cfg.authToken });
  return sharedClient;
}
