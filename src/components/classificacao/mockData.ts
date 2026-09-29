import { GuiaRebeneficio } from './types';

export const REBENEFICIO_STORAGE_KEY = 'talos_rebeneficio_guias_v1';

// Base oficial inicia vazia: dados reais são inseridos pelo operador ou importados via planilha
export const INITIAL_GUIAS_MOCK: GuiaRebeneficio[] = [];

const MOCK_DEPOSITANTES = [
  'Fazenda Santa Maria - José Carlos',
  'Cooperativa dos Cafeicultores do Cerrado',
  'Agropecuária Rio Brilhante',
  'Sitio Boa Vista - Marcos Prado',
  'Fazenda Primavera Exportadora',
  'Cafés do Sul de Minas Ltda'
];

export const isMockGuia = (g: { id?: string; depositante?: string; numeroGuia?: string }): boolean => {
  if (!g) return false;
  if (g.id && g.id.startsWith('guia-demo-')) return true;
  if (g.depositante && MOCK_DEPOSITANTES.includes(g.depositante)) return true;
  if (g.numeroGuia && ['G-10492', 'G-10495', 'G-10501', 'G-10508', 'G-10515', 'G-10480'].includes(g.numeroGuia)) return true;
  return false;
};

export const loadStoredGuias = (): GuiaRebeneficio[] => {
  try {
    const raw = localStorage.getItem(REBENEFICIO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        // Remove estritamente quaisquer guias mock/demonstração residuais
        const reais = parsed.filter(g => !isMockGuia(g));
        return reais;
      }
    }
  } catch (_) {}
  return [];
};

export const saveStoredGuias = (guias: GuiaRebeneficio[]) => {
  try {
    const reais = guias.filter(g => !isMockGuia(g));
    localStorage.setItem(REBENEFICIO_STORAGE_KEY, JSON.stringify(reais));
  } catch (_) {}
};
