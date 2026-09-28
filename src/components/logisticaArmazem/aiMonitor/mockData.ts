// src/components/logisticaArmazem/aiMonitor/mockData.ts
import { ContratoLogistico, ConfigMonitorLogistica, ResponsavelEtapa } from './types';

export const DEFAULT_RESPONSAVEIS: Record<string, ResponsavelEtapa> = {
  booking: {
    id: 'resp-booking',
    etapa: 'booking',
    tituloEtapa: 'Booking & Armador',
    nome: 'Juliana',
    email: 'juliana@empresa.com',
    whatsapp: '+5514999999999',
    cargo: 'Analista de Fretes & Booking',
    supervisorNome: 'Rodrigo (Supervisor Comex)',
    supervisorEmail: 'rodrigo.comex@empresa.com',
    supervisorWhatsapp: '+5514997771122',
    gerenteNome: 'Marcos (Gerente de Logística)',
    gerenteEmail: 'marcos.log@empresa.com',
    gerenteWhatsapp: '+5514991113344'
  },
  amostra: {
    id: 'resp-amostra',
    etapa: 'amostra',
    tituloEtapa: 'Amostras de Embarque',
    nome: 'Gustavo',
    email: 'gustavo@empresa.com',
    whatsapp: '+5514988888888',
    cargo: 'Líder de Classificação & Qualidade',
    supervisorNome: 'Fernanda (Supervisora Qualidade)',
    supervisorEmail: 'fernanda.qualidade@empresa.com',
    supervisorWhatsapp: '+5514998882233',
    gerenteNome: 'Marcos (Gerente de Logística)',
    gerenteEmail: 'marcos.log@empresa.com',
    gerenteWhatsapp: '+5514991113344'
  },
  marcacao: {
    id: 'resp-marcacao',
    etapa: 'marcacao',
    tituloEtapa: 'Marcação de Sacaria',
    nome: 'Carlos Eduardo',
    email: 'carlos.armazem@empresa.com',
    whatsapp: '+5514996667777',
    cargo: 'Encarregado de Marcação & Lotes',
    supervisorNome: 'Lucas (Supervisor de Pátio)',
    supervisorEmail: 'lucas.patio@empresa.com',
    supervisorWhatsapp: '+5514997773344',
    gerenteNome: 'Marcos (Gerente de Logística)',
    gerenteEmail: 'marcos.log@empresa.com',
    gerenteWhatsapp: '+5514991113344'
  },
  si: {
    id: 'resp-si',
    etapa: 'si',
    tituloEtapa: 'Instruções de Embarque (SI)',
    nome: 'Mariana Lima',
    email: 'mariana.docs@empresa.com',
    whatsapp: '+5514995554444',
    cargo: 'Especialista em Documentação & SI',
    supervisorNome: 'Rodrigo (Supervisor Comex)',
    supervisorEmail: 'rodrigo.comex@empresa.com',
    supervisorWhatsapp: '+5514997771122',
    gerenteNome: 'Marcos (Gerente de Logística)',
    gerenteEmail: 'marcos.log@empresa.com',
    gerenteWhatsapp: '+5514991113344'
  },
  cafe_pronto: {
    id: 'resp-cafe',
    etapa: 'cafe_pronto',
    tituloEtapa: 'Benefício & Preparação do Café',
    nome: 'Antonio Ribeiro',
    email: 'antonio.producao@empresa.com',
    whatsapp: '+5514994443333',
    cargo: 'Supervisor de Produção & Benefício',
    supervisorNome: 'Diretoria Industrial',
    supervisorEmail: 'industrial@empresa.com',
    supervisorWhatsapp: '+5514993332211',
    gerenteNome: 'Marcos (Gerente de Logística)',
    gerenteEmail: 'marcos.log@empresa.com',
    gerenteWhatsapp: '+5514991113344'
  },
  fumigacao: {
    id: 'resp-fumigacao',
    etapa: 'fumigacao',
    tituloEtapa: 'Fumigação & Quarentena',
    nome: 'Biotec Sanidade Agrícola',
    email: 'operacoes@biotecsanidade.com.br',
    whatsapp: '+5514993331122',
    cargo: 'Empresa Credenciada MAPA',
    supervisorNome: 'Lucas (Supervisor de Pátio)',
    supervisorEmail: 'lucas.patio@empresa.com',
    supervisorWhatsapp: '+5514997773344',
    gerenteNome: 'Marcos (Gerente de Logística)',
    gerenteEmail: 'marcos.log@empresa.com',
    gerenteWhatsapp: '+5514991113344'
  },
  estufagem: {
    id: 'resp-estufagem',
    etapa: 'estufagem',
    tituloEtapa: 'Estufagem & Ovação de Contêiner',
    nome: 'Robson Santos',
    email: 'robson.estufagem@empresa.com',
    whatsapp: '+5514992221100',
    cargo: 'Líder de Estufagem & Lacres',
    supervisorNome: 'Lucas (Supervisor de Pátio)',
    supervisorEmail: 'lucas.patio@empresa.com',
    supervisorWhatsapp: '+5514997773344',
    gerenteNome: 'Marcos (Gerente de Logística)',
    gerenteEmail: 'marcos.log@empresa.com',
    gerenteWhatsapp: '+5514991113344'
  }
};

export const DEFAULT_CONFIG_LOGISTICA: ConfigMonitorLogistica = {
  linkPowerBi: 'https://app.powerbi.com/view?r=eyJrIjoiNjQ5NDkxYTctZTdiNi00ZmMyLTg2NzEtNmE1MTU1N2U0ZGI5IiwidCI6IjQ5N2U1MGE0LWY5NzMtNDJmZS04MmRhLWVkMGQyMmY0MjMzYiJ9',
  horarioVerificacaoAutomatica: '07:00',
  intervaloAtualizacaoMinutos: 60,
  grupoWhatsappNome: 'Logística & Exportação Capricornio',
  grupoWhatsappNumero: 'https://chat.whatsapp.com/ExemploGrupoLogistica',
  gerenteGeralEmail: 'gerencia.logistica@capricornio.com',
  gerenteGeralWhatsapp: '+5514991113344',
  responsaveis: DEFAULT_RESPONSAVEIS as any,
  ultimaAtualizacao: '2026-09-17T07:00:00'
};

export const BASE_CONTRATOS_REAIS_LOGISTICA: ContratoLogistico[] = [
  {
    id: 'cnt-25487',
    numeroContrato: '25487',
    numeroVenda: 'V25487',
    cliente: 'Olam International Hamburg',
    destino: 'Hamburgo, Alemanha',
    portoEmbarque: 'Porto de Santos (BTP)',
    quantidadeSacas: 320,
    tipoCafe: 'Café Arábica Especial Catuaí Vermelho CD',
    dataCriacao: '2026-09-02',
    dataEstufagemPrevista: '2026-09-18',
    etd: '2026-09-22', // 5 dias (menor que 7 dias)
    statusBooking: 'Pendente', // Alerta
    statusAmostra: 'Aprovada',
    statusMarcacao: 'Aprovado',
    statusSI: 'Recebida',
    statusCafePronto: 'Sim',
    statusFumigacao: 'Realizada',
    diasAteEtd: 5,
    nivelRisco: 'ALTO', // ETD < 7 E booking pendente
    pendenciasAtivas: [],
    ultimaVerificacao: '2026-09-17T07:00:00'
  },
  {
    id: 'cnt-25501',
    numeroContrato: '25501',
    numeroVenda: 'V25501',
    cliente: 'Mitsui & Co. Roasters Tokyo',
    destino: 'Yokohama, Japão',
    portoEmbarque: 'Porto de Santos (Santos Brasil)',
    quantidadeSacas: 640,
    tipoCafe: 'Bourbon Amarelo Microlote Honey 86pts',
    dataCriacao: '2026-09-01',
    dataEstufagemPrevista: '2026-09-19',
    etd: '2026-09-23', // 6 dias (menor que 7 dias)
    statusBooking: 'Pendente', // Alerta
    statusAmostra: 'Pendente', // Alerta
    statusMarcacao: 'Em Andamento', // != Aprovado (Alerta)
    statusSI: 'Aguardando', // Alerta
    statusCafePronto: 'Não', // Alerta
    statusFumigacao: 'Pendente', // Alerta
    diasAteEtd: 6,
    nivelRisco: 'ALTO',
    pendenciasAtivas: [],
    ultimaVerificacao: '2026-09-17T07:00:00'
  },
  {
    id: 'cnt-25510',
    numeroContrato: '25510',
    numeroVenda: 'V25510',
    cliente: 'Volcafe USA Corp.',
    destino: 'Nova York / New Jersey, EUA',
    portoEmbarque: 'Porto de Santos (DP World)',
    quantidadeSacas: 960,
    tipoCafe: 'Café Arábica Natural Padrão NY2/3',
    dataCriacao: '2026-09-05',
    dataEstufagemPrevista: '2026-09-24',
    etd: '2026-09-29', // 12 dias
    statusBooking: 'Pendente', // Alerta
    statusAmostra: 'Aprovada',
    statusMarcacao: 'Aprovado',
    statusSI: 'Recebida',
    statusCafePronto: 'Sim',
    statusFumigacao: 'Agendada',
    diasAteEtd: 12,
    nivelRisco: 'MEDIO',
    pendenciasAtivas: [],
    ultimaVerificacao: '2026-09-17T07:00:00'
  },
  {
    id: 'cnt-25518',
    numeroContrato: '25518',
    numeroVenda: 'V25518',
    cliente: 'Nespresso Suisse SA',
    destino: 'Antuérpia, Bélgica',
    portoEmbarque: 'Porto de Santos (BTP)',
    quantidadeSacas: 640,
    tipoCafe: 'Arábica Fazenda Califórnia Rainforest',
    dataCriacao: '2026-09-08',
    dataEstufagemPrevista: '2026-09-20',
    etd: '2026-09-24', // 7 dias
    statusBooking: 'Confirmado',
    statusAmostra: 'Em Análise', // Alerta
    statusMarcacao: 'Aprovado',
    statusSI: 'Recebida',
    statusCafePronto: 'Sim',
    statusFumigacao: 'Realizada',
    diasAteEtd: 7,
    nivelRisco: 'ALTO', // ETD <= 7 E pendência amostra
    pendenciasAtivas: [],
    ultimaVerificacao: '2026-09-17T07:00:00'
  },
  {
    id: 'cnt-25525',
    numeroContrato: '25525',
    numeroVenda: 'V25525',
    cliente: 'Lavazza SpA Torino',
    destino: 'Gênova, Itália',
    portoEmbarque: 'Porto de Santos (Santos Brasil)',
    quantidadeSacas: 1280,
    tipoCafe: 'Blend Espresso Especial Capricornio',
    dataCriacao: '2026-08-25',
    dataEstufagemPrevista: '2026-09-15', // Vencida! (Hoje é 17/09)
    etd: '2026-09-21', // 4 dias
    statusBooking: 'Confirmado',
    statusAmostra: 'Aprovada',
    statusMarcacao: 'Aprovado',
    statusSI: 'Recebida',
    statusCafePronto: 'Sim',
    statusFumigacao: 'Pendente', // Alerta
    diasAteEtd: 4,
    nivelRisco: 'ALTO',
    pendenciasAtivas: [],
    ultimaVerificacao: '2026-09-17T07:00:00'
  },
  {
    id: 'cnt-25530',
    numeroContrato: '25530',
    numeroVenda: 'V25530',
    cliente: 'Tchibo Coffee Hamburg',
    destino: 'Bremen, Alemanha',
    portoEmbarque: 'Porto de Santos (DP World)',
    quantidadeSacas: 320,
    tipoCafe: 'Catuaí Amarelo Cereja Descascado 84pts',
    dataCriacao: '2026-09-10',
    dataEstufagemPrevista: '2026-09-28',
    etd: '2026-10-05', // 18 dias
    statusBooking: 'Confirmado',
    statusAmostra: 'Aprovada',
    statusMarcacao: 'Aprovado',
    statusSI: 'Recebida',
    statusCafePronto: 'Sim',
    statusFumigacao: 'Realizada',
    diasAteEtd: 18,
    nivelRisco: 'BAIXO',
    pendenciasAtivas: [],
    ultimaVerificacao: '2026-09-17T07:00:00'
  }
];

export const INITIAL_CONTRATOS_LOGISTICA = BASE_CONTRATOS_REAIS_LOGISTICA;
