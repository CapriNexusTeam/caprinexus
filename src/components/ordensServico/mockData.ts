import { OrdemServico, OsDepartment, OsEquipment, OsCollaborator, OsMaintenanceType, OsTechnician } from './types';

export const DEPARTMENTS: OsDepartment[] = [
  'Administração',
  'Armazém',
  'Capricornio (Prédio)',
  'Classificação',
  'Portaria',
  'Recepção Funcionários'
];

export const MAINTENANCE_TYPES: OsMaintenanceType[] = [
  'Corretiva',
  'Emergencial',
  'Instalação/Melhoria',
  'Manutenção de Processos',
  'Predial',
  'Preditiva',
  'Preventiva'
];

export const TECHNICIANS: OsTechnician[] = [
  'Terceiro',
  'Equipe Interna'
];

export const INITIAL_EQUIPMENTS: OsEquipment[] = [
  // Ares Condicionados (1 a 13)
  { id: 'eq-ac-01', tag: 'AC-01', nome: 'Ar Condicionado Split 12k - Diretoria', setor: 'Diretoria', departamento: 'Capricornio (Prédio)' },
  { id: 'eq-ac-02', tag: 'AC-02', nome: 'Ar Condicionado Split 18k - Sala de Prova', setor: 'Sala de Prova', departamento: 'Classificação' },
  { id: 'eq-ac-03', tag: 'AC-03', nome: 'Ar Condicionado Split 12k - Sala de Torra', setor: 'Sala de Torra', departamento: 'Classificação' },
  { id: 'eq-ac-04', tag: 'AC-04', nome: 'Ar Condicionado Split 24k - Administração Geral', setor: 'Administrativo', departamento: 'Administração' },
  { id: 'eq-ac-05', tag: 'AC-05', nome: 'Ar Condicionado Split 12k - RH / DP', setor: 'RH', departamento: 'Administração' },
  { id: 'eq-ac-06', tag: 'AC-06', nome: 'Ar Condicionado Split 12k - Financeiro', setor: 'Financeiro', departamento: 'Administração' },
  { id: 'eq-ac-07', tag: 'AC-07', nome: 'Ar Condicionado Split 18k - Laboratório Q-Grader', setor: 'Laboratório', departamento: 'Classificação' },
  { id: 'eq-ac-08', tag: 'AC-08', nome: 'Ar Condicionado Split 12k - Recepção Prédio', setor: 'Recepção', departamento: 'Capricornio (Prédio)' },
  { id: 'eq-ac-09', tag: 'AC-09', nome: 'Ar Condicionado Split 12k - Sala de Reunião A', setor: 'Reuniões', departamento: 'Capricornio (Prédio)' },
  { id: 'eq-ac-10', tag: 'AC-10', nome: 'Ar Condicionado Split 12k - Sala de Reunião B', setor: 'Reuniões', departamento: 'Capricornio (Prédio)' },
  { id: 'eq-ac-11', tag: 'AC-11', nome: 'Ar Condicionado Split 18k - Sala de Vácuo', setor: 'Sala de Vácuo', departamento: 'Armazém' },
  { id: 'eq-ac-12', tag: 'AC-12', nome: 'Ar Condicionado Split 9k - Portaria Principal', setor: 'Portaria', departamento: 'Portaria' },
  { id: 'eq-ac-13', tag: 'AC-13', nome: 'Ar Condicionado Split 12k - Refeitório', setor: 'Copa / Refeitório', departamento: 'Recepção Funcionários' },

  // Balanças e Pesagem
  { id: 'eq-bal-01', tag: 'BAL-01', nome: 'Balança Rodoviária 80 Toneladas', setor: 'Portaria / Recepção', departamento: 'Portaria' },
  { id: 'eq-bal-02', tag: 'BAL-02', nome: 'Balança de Fluxo Ensacadeira 60kg', setor: 'Ensacamento', departamento: 'Armazém' },
  { id: 'eq-bal-03', tag: 'BAL-03', nome: 'Balança de Precisão Q-Grader 0.01g', setor: 'Sala de Prova', departamento: 'Classificação' },
  { id: 'eq-bal-04', tag: 'BAL-04', nome: 'Balança de Big Bag 2000kg', setor: 'Expedição Big Bag', departamento: 'Armazém' },

  // Maquinários Industriais de Café
  { id: 'eq-maq-01', tag: 'PAD-01', nome: 'Padronizadora de Café de Peneiras', setor: 'Rebenefício', departamento: 'Armazém' },
  { id: 'eq-maq-02', tag: 'DEN-01', nome: 'Mesa Densimétrica Gravimétrica 01', setor: 'Rebenefício', departamento: 'Armazém' },
  { id: 'eq-maq-03', tag: 'DEN-02', nome: 'Mesa Densimétrica Gravimétrica 02', setor: 'Rebenefício', departamento: 'Armazém' },
  { id: 'eq-maq-04', tag: 'CP-01', nome: 'Catador de Pedras Contínuo', setor: 'Rebenefício', departamento: 'Armazém' },
  { id: 'eq-maq-05', tag: 'TOM-01', nome: 'Tombador Hidráulico de Carretas', setor: 'Moega / Recepção', departamento: 'Armazém' },
  { id: 'eq-maq-06', tag: 'ELE-01', nome: 'Elevador de Canecas 01 - Recepção', setor: 'Recepção Grãos', departamento: 'Armazém' },
  { id: 'eq-maq-07', tag: 'ELE-02', nome: 'Elevador de Canecas 02 - Silos Pulmão', setor: 'Armazenagem', departamento: 'Armazém' },
  { id: 'eq-maq-08', tag: 'ELE-03', nome: 'Elevador de Canecas 03 - Rebenefício', setor: 'Rebenefício', departamento: 'Armazém' },
  { id: 'eq-maq-09', tag: 'ELE-04', nome: 'Elevador de Canecas 04 - Expedição', setor: 'Expedição', departamento: 'Armazém' },
  { id: 'eq-maq-10', tag: 'SEL-01', nome: 'Seladora Contínua a Vácuo', setor: 'Embalagem Vácuo', departamento: 'Armazém' },
  { id: 'eq-maq-11', tag: 'SEL-02', nome: 'Seladora Pneumática de Sacaria', setor: 'Ensacamento', departamento: 'Armazém' },

  // Compressores e Utilidades
  { id: 'eq-cmp-01', tag: 'CMP-01', nome: 'Compressor de Parafuso Schulz 30HP', setor: 'Casa de Compressores', departamento: 'Armazém' },
  { id: 'eq-cmp-02', tag: 'CMP-02', nome: 'Compressor Reserva Atlas Copco 15HP', setor: 'Casa de Compressores', departamento: 'Armazém' },
  { id: 'eq-cmp-03', tag: 'SEC-01', nome: 'Secador de Ar Comprimido por Refrigeração', setor: 'Casa de Compressores', departamento: 'Armazém' },

  // Movimentação & Logística
  { id: 'eq-emp-01', tag: 'EMP-01', nome: 'Empilhadeira Elétrica Hyster 2.5T', setor: 'Galpão 01', departamento: 'Armazém' },
  { id: 'eq-emp-02', tag: 'EMP-02', nome: 'Empilhadeira GLP Toyota 2.5T', setor: 'Pátio / Expedição', departamento: 'Armazém' },
  { id: 'eq-emp-03', tag: 'EMP-03', nome: 'Paleteira Elétrica Tracionária 2.0T', setor: 'Expedição', departamento: 'Armazém' },

  // Infraestrutura e Prédio
  { id: 'eq-inf-01', tag: 'INF-01', nome: 'Quadro Geral de Distribuição Elétrica (QGDF)', setor: 'Subestação', departamento: 'Capricornio (Prédio)' },
  { id: 'eq-inf-02', tag: 'INF-02', nome: 'Grupo Gerador Diesel Stemac 150kVA', setor: 'Gerador', departamento: 'Capricornio (Prédio)' },
  { id: 'eq-inf-03', tag: 'INF-03', nome: 'Sistema Hidráulico e Caixa D\'Água 20.000L', setor: 'Infraestrutura Predial', departamento: 'Capricornio (Prédio)' },
  { id: 'eq-inf-04', tag: 'INF-04', nome: 'Portão Eletrônico e Cancelas de Acesso', setor: 'Portaria', departamento: 'Portaria' },
  { id: 'eq-inf-05', tag: 'INF-05', nome: 'Vestiários e Instalações Sanitárias', setor: 'Vestiários', departamento: 'Recepção Funcionários' },

  // Laboratório de Qualidade
  { id: 'eq-lab-01', tag: 'LAB-01', nome: 'Torrador de Prova IKAWA Sample Roaster', setor: 'Sala de Torra', departamento: 'Classificação' },
  { id: 'eq-lab-02', tag: 'LAB-02', nome: 'Determinador de Umidade Gehaka G650i', setor: 'Sala de Prova', departamento: 'Classificação' },
  { id: 'eq-lab-03', tag: 'LAB-03', nome: 'Medidor de Atividade de Água (Aw)', setor: 'Laboratório', departamento: 'Classificação' }
];

export const INITIAL_COLLABORATORS: OsCollaborator[] = [];

export const INITIAL_ORDERS: OrdemServico[] = [];

export const QUICK_PREVENTIVAS_TEMPLATES = [
  {
    titulo: 'Revisão Geral de Ares-Condicionados (13 Unidades)',
    tipo: 'Preventiva' as OsMaintenanceType,
    departamento: 'Capricornio (Prédio)' as OsDepartment,
    descricao: 'Higienização química semestral de serpentinas, turbinas, troca de filtros de ar e verificação de carga de gás em todos os aparelhos de ar-condicionado da fábrica e escritório.',
    equipamentosTags: ['AC-01', 'AC-02', 'AC-03', 'AC-04', 'AC-05', 'AC-06', 'AC-07', 'AC-08', 'AC-09', 'AC-10', 'AC-11', 'AC-12', 'AC-13']
  },
  {
    titulo: 'Calibração e Aferição de Todas as Balanças',
    tipo: 'Preventiva' as OsMaintenanceType,
    departamento: 'Armazém' as OsDepartment,
    descricao: 'Aferição metrológica com pesos-padrão certificados em todas as balanças operacionais (Rodoviária, Ensacadeiras e Q-Grader) antes do pico de safra.',
    equipamentosTags: ['BAL-01', 'BAL-02', 'BAL-03', 'BAL-04']
  },
  {
    titulo: 'Manutenção Preventiva de Elevadores de Canecas',
    tipo: 'Preventiva' as OsMaintenanceType,
    departamento: 'Armazém' as OsDepartment,
    descricao: 'Revisão periódica de correias, tensionamento, alinhamento de polias motrizes e inspeção de canecas plásticas.',
    equipamentosTags: ['ELE-01', 'ELE-02', 'ELE-03', 'ELE-04']
  },
  {
    titulo: 'Inspeção de Compressores e Secador de Ar',
    tipo: 'Preventiva' as OsMaintenanceType,
    departamento: 'Armazém' as OsDepartment,
    descricao: 'Verificação do nível de óleo sintético, drenagem de condensado, limpeza de radiadores e inspeção de válvulas de segurança.',
    equipamentosTags: ['CMP-01', 'CMP-02', 'SEC-01']
  }
];
