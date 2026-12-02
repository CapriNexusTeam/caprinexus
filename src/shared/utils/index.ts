// src/shared/utils/index.ts
// Utilitários compartilhados de formatação, normalização e exportação.

export * from '../../utils';

export function normalizeUsername(raw: unknown): string {
  return String(raw || '').trim().toLowerCase().replace(/^@+/, '');
}

export function normalizeAreaKey(raw: unknown): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}
