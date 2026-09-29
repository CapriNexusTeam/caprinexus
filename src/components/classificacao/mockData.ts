import { GuiaRebeneficio } from './types';

export const REBENEFICIO_STORAGE_KEY = 'talos_rebeneficio_guias_v1';

export const INITIAL_GUIAS_MOCK: GuiaRebeneficio[] = [
  {
    id: 'guia-demo-001',
    ordem: 1,
    depositante: 'Fazenda Santa Maria - José Carlos',
    numeroGuia: 'G-10492',
    certificado: 'Rainforest Alliance',
    quantidadeSacas: 850,
    dataEnvio: '2026-09-18',
    dataInicioProcessamento: '2026-09-21',
    previsaoTermino: '2026-09-22',
    status: 'Em execução',
    producaoDia: 850,
    dataProducao: '2026-09-22',
    observacoes: 'Lote cereja descascado - padrão especial 84+'
  },
  {
    id: 'guia-demo-002',
    ordem: 2,
    depositante: 'Cooperativa dos Cafeicultores do Cerrado',
    numeroGuia: 'G-10495',
    certificado: 'UTZ Certified',
    quantidadeSacas: 1200,
    dataEnvio: '2026-09-20',
    dataInicioProcessamento: '2026-09-23',
    previsaoTermino: '2026-09-25',
    status: 'Em execução',
    producaoDia: 920,
    dataProducao: '2026-09-23',
    observacoes: 'Preparo para exportação contêiner 40ft'
  },
  {
    id: 'guia-demo-003',
    ordem: 3,
    depositante: 'Agropecuária Rio Brilhante',
    numeroGuia: 'G-10501',
    certificado: 'Fairtrade',
    quantidadeSacas: 650,
    dataEnvio: '2026-09-22',
    status: 'Pendente',
    observacoes: 'Aguardando liberação de laudo de classificação'
  },
  {
    id: 'guia-demo-004',
    ordem: 4,
    depositante: 'Sitio Boa Vista - Marcos Prado',
    numeroGuia: 'G-10508',
    certificado: 'Orgânico Brasil',
    quantidadeSacas: 1450,
    dataEnvio: '2026-09-23',
    status: 'Pendente',
    observacoes: 'Prioridade média - embarque previsto para outubro'
  },
  {
    id: 'guia-demo-005',
    ordem: 5,
    depositante: 'Fazenda Primavera Exportadora',
    numeroGuia: 'G-10515',
    certificado: 'Rainforest Alliance',
    quantidadeSacas: 980,
    dataEnvio: '2026-09-24',
    status: 'Pendente',
    observacoes: 'Lote bica corrida para peneiramento 16+'
  },
  {
    id: 'guia-demo-006',
    ordem: 6,
    depositante: 'Cafés do Sul de Minas Ltda',
    numeroGuia: 'G-10480',
    certificado: 'Convencional',
    quantidadeSacas: 1100,
    dataEnvio: '2026-09-12',
    dataInicioProcessamento: '2026-09-15',
    previsaoTermino: '2026-09-17',
    status: 'Concluído',
    producaoDia: 1100,
    dataProducao: '2026-09-17',
    observacoes: 'Finalizado com 100% de conformidade'
  }
];

export const loadStoredGuias = (): GuiaRebeneficio[] => {
  try {
    const raw = localStorage.getItem(REBENEFICIO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (_) {}
  return INITIAL_GUIAS_MOCK;
};

export const saveStoredGuias = (guias: GuiaRebeneficio[]) => {
  try {
    localStorage.setItem(REBENEFICIO_STORAGE_KEY, JSON.stringify(guias));
  } catch (_) {}
};
