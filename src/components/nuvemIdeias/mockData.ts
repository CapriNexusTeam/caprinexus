import { NuvemIdeiaItem } from '../../types';

export const INITIAL_IDEIAS_SEED: NuvemIdeiaItem[] = [
  {
    id: 'ideia-001',
    problema: 'Queda de sacaria e rompimento de embalagens no tombamento da esteira para o rebenefício nos horários de maior velocidade.',
    ideia: 'Instalação de chapa guia emborrachada de amortecimento no final da esteira elevatória para suavizar a descida das sacas de 60kg.',
    setor: 'Rebenefício / Silos',
    data: '2026-08-10',
    colaborador: 'Carlos Silva',
    colaboradorEmail: 'carlos.silva@capricorniocoffees.com.br',
    status: 'APLICADA',
    acaoTomada: 'Equipe de manutenção confeccionou e instalou guia emborrachada com manta amortecedora. Redução de 95% de rasgos em sacas.',
    responsavelAcao: 'Mecânica / Manutenção',
    dataAplicacao: '2026-08-18',
    beneficioEsperado: 'Redução de Custos & Desperdício',
    votos: 14,
    createdAt: '2026-08-10T09:30:00.000Z'
  },
  {
    id: 'ideia-002',
    problema: 'Ponto cego e risco de colisão entre empilhadeiras e pedestres no cruzamento da Rua 12 com o acesso da Expedição.',
    ideia: 'Instalar espelhos parabólicos convexos nos dois pilares e demarcar faixa de pedestre luminosa no piso.',
    setor: 'Armazém',
    data: '2026-08-15',
    colaborador: 'Marcos Souza (Empilhadeirista)',
    colaboradorEmail: 'marcos.souza@capricorniocoffees.com.br',
    status: 'APLICADA',
    acaoTomada: 'SESMT e Operações fixaram 2 espelhos convexos de 80cm e repintaram as faixas de pedestre com tinta epóxi de alta visibilidade.',
    responsavelAcao: 'SESMT / Segurança',
    dataAplicacao: '2026-08-22',
    beneficioEsperado: 'Segurança & Ergonomia',
    votos: 22,
    createdAt: '2026-08-15T14:15:00.000Z'
  },
  {
    id: 'ideia-003',
    problema: 'Excesso de calor na cabine das empilhadeiras nos turnos da tarde, provocando fadiga precoce aos operadores.',
    ideia: 'Adaptar suporte térmico isolante para garrafas de água e instalar pequenos defletores de ar nas colunas frontais.',
    setor: 'Armazém',
    data: '2026-08-28',
    colaborador: 'Rafael Oliveira (Empilhadeirista)',
    colaboradorEmail: 'rafael.oliveira@capricorniocoffees.com.br',
    status: 'EM_IMPLANTACAO',
    acaoTomada: 'Piloto aprovado pelo gestor de logística. Comprados suportes e instalados nas empilhadeiras 01 e 03 para validação da equipe.',
    responsavelAcao: 'Supervisão de Logística',
    dataAplicacao: '2026-09-02',
    beneficioEsperado: 'Segurança & Ergonomia',
    votos: 9,
    createdAt: '2026-08-28T11:00:00.000Z'
  },
  {
    id: 'ideia-004',
    problema: 'Demora na localização e conferência visual de lotes de café de terceiros nas ruas de estivagem.',
    ideia: 'Implementar porta-etiquetas magnéticos com código de barras/QR Code nos montantes das ruas para leitura móvel rápida.',
    setor: 'Expedição',
    data: '2026-09-01',
    colaborador: 'Fernanda Costa (Conferente)',
    colaboradorEmail: 'fernanda.costa@capricorniocoffees.com.br',
    status: 'EM_ANALISE',
    acaoTomada: '',
    responsavelAcao: '',
    beneficioEsperado: 'Produtividade & Agilidade',
    votos: 7,
    createdAt: '2026-09-01T08:45:00.000Z'
  },
  {
    id: 'ideia-005',
    problema: 'Iluminação amarelada fraca no setor de costura e ensaque, dificultando a inspeção de linhas e etiquetas.',
    ideia: 'Substituição das lâmpadas de vapor metálico por luminárias industriais LED 5000K de alta eficiência com facho direcionado.',
    setor: 'Manutenção & Engenharia',
    data: '2026-08-05',
    colaborador: 'Lucas Mendes (Elétrica)',
    colaboradorEmail: 'lucas.mendes@capricorniocoffees.com.br',
    status: 'APLICADA',
    acaoTomada: 'Troca de 8 luminárias executada em parada preventiva. Aumento de 70% nos lux na bancada de ensaque com menor consumo de energia.',
    responsavelAcao: 'Engenharia de Manutenção',
    dataAplicacao: '2026-08-12',
    beneficioEsperado: 'Qualidade & Padronização',
    votos: 18,
    createdAt: '2026-08-05T16:20:00.000Z'
  },
  {
    id: 'ideia-006',
    problema: 'Ruído excessivo gerado pelo compressor reserva nos momentos de pico do ensaque a vácuo.',
    ideia: 'Construir caixa acústica em alvenaria em torno da central externa de compressores.',
    setor: 'Qualidade & Laboratório',
    data: '2026-08-19',
    colaborador: 'João Pereira',
    colaboradorEmail: 'joao.pereira@capricorniocoffees.com.br',
    status: 'RECUSADA',
    acaoTomada: 'Após medição de decibéis pelo SESMT, foi constatado que o nível estava dentro da NR-15. Optou-se apenas pelo enclausuramento flexível já existente.',
    responsavelAcao: 'Comitê de Melhoria',
    dataAplicacao: '2026-08-25',
    beneficioEsperado: 'Segurança & Ergonomia',
    votos: 3,
    createdAt: '2026-08-19T10:10:00.000Z'
  }
];

export const STORAGE_KEY_IDEIAS = 'talos_nuvem_ideias_records_v1';

export const loadStoredIdeias = (): NuvemIdeiaItem[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_IDEIAS);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('[NuvemIdeias] Erro ao ler dados locais:', e);
  }
  return INITIAL_IDEIAS_SEED;
};

export const saveStoredIdeias = (items: NuvemIdeiaItem[]): void => {
  try {
    localStorage.setItem(STORAGE_KEY_IDEIAS, JSON.stringify(items));
  } catch (e) {
    console.warn('[NuvemIdeias] Erro ao salvar dados locais:', e);
  }
};
