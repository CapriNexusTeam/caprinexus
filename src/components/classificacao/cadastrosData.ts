export interface ItemCadastroFila {
  id: string;
  nome: string;
  ativo: boolean;
  criadoEm?: string;
  atualizadoEm?: string;
}

export const DEPOSITANTES_PADRAO_INICIAIS: ItemCadastroFila[] = [
  { id: 'dep-1', nome: 'EISA', ativo: true },
  { id: 'dep-2', nome: 'CAPRICORNIO', ativo: true },
  { id: 'dep-3', nome: 'COOXUPE', ativo: true },
  { id: 'dep-4', nome: 'MINASUL', ativo: true },
  { id: 'dep-5', nome: 'COCAPEC', ativo: true },
  { id: 'dep-6', nome: 'EXPOCACER', ativo: true }
];

export const ASPECTOS_PADRAO_INICIAIS: ItemCadastroFila[] = [
  { id: 'asp-1', nome: 'Bom', ativo: true },
  { id: 'asp-2', nome: 'Peliculado', ativo: true },
  { id: 'asp-3', nome: 'Barrento', ativo: true },
  { id: 'asp-4', nome: 'Regular', ativo: true },
  { id: 'asp-5', nome: 'Rendido', ativo: true },
  { id: 'asp-6', nome: 'Verde', ativo: true },
  { id: 'asp-7', nome: 'Chocho', ativo: true }
];

export const STORAGE_KEY_DEPOSITANTES = 'capri_rebeneficio_cad_depositantes_v1';
export const STORAGE_KEY_ASPECTOS = 'capri_rebeneficio_cad_aspectos_v1';

export function loadStoredDepositantes(): ItemCadastroFila[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DEPOSITANTES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  return DEPOSITANTES_PADRAO_INICIAIS;
}

export function saveStoredDepositantes(items: ItemCadastroFila[]) {
  try {
    localStorage.setItem(STORAGE_KEY_DEPOSITANTES, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent('capri_depositantes_updated', { detail: items }));
  } catch (_) {}
}

export function loadStoredAspectos(): ItemCadastroFila[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ASPECTOS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (_) {}
  return ASPECTOS_PADRAO_INICIAIS;
}

export function saveStoredAspectos(items: ItemCadastroFila[]) {
  try {
    localStorage.setItem(STORAGE_KEY_ASPECTOS, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent('capri_aspectos_updated', { detail: items }));
  } catch (_) {}
}
