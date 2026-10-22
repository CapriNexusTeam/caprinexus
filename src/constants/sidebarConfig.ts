// src/constants/sidebarConfig.ts
// Configurações globais e limites centralizados para a Sidebar Redimensionável do CAPRI NEXUS

export const SIDEBAR_MIN_WIDTH = 240;      // Largura mínima confortável com ícones, botões e labels
export const SIDEBAR_DEFAULT_WIDTH = 300;  // Largura padrão homologada de fábrica
export const SIDEBAR_MAX_WIDTH = 520;      // Largura máxima para não comprometer o conteúdo principal
export const SIDEBAR_STORAGE_KEY = 'capri_sidebar_width_v1';

export function clampSidebarWidth(width: number): number {
  if (isNaN(width) || width <= 0) return SIDEBAR_DEFAULT_WIDTH;
  return Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, Math.round(width)));
}

export function getInitialSidebarWidth(): number {
  if (typeof window === 'undefined') return SIDEBAR_DEFAULT_WIDTH;
  try {
    const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    if (saved) {
      const parsed = parseFloat(saved);
      if (!isNaN(parsed)) {
        return clampSidebarWidth(parsed);
      }
    }
  } catch {}
  return SIDEBAR_DEFAULT_WIDTH;
}
