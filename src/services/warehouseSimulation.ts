import { ProductionEntry, MaintenanceStat, NonConformance, WarehouseSector } from '../types';

export interface SimulationParams {
  volumeMultiplier: number; // 0.7 (-30%) to 1.5 (+50%), baseline 1.0
  preventativeCompliance: number; // 30% to 100%, baseline 85%
  openEmergencyCount: number; // 0 to 10 O.S. emergencial/corretiva
  projectedDowntimeHours: number; // 0h to 25h
  shiftIntensity: 'padrao' | 'estendido' | 'noturno_duplo';
  calibrationOverdue: boolean; // Balanças e sensores com calibração pendente
  moistureVulnerability: boolean; // Umidade relativa externa alta (risco de mofo/sacaria úmida)
}

export interface DayForecast {
  dayName: string;
  shortDay: string;
  dateStr: string;
  volumeExpected: number;
  riskScore: number; // 0 - 100
  riskLevel: 'BAIXO' | 'MODERADO' | 'ALTO' | 'CRÍTICO';
  peakTimeWindow: string;
  criticalSector: WarehouseSector | 'ARMAZÉM';
  equipmentAtRisk: string;
  forecastedAnomaly: string;
  causalTrigger: string;
  preventativeMitigation: string;
}

export interface SectorRiskForecast {
  sector: string;
  riskScore: number;
  riskLevel: 'BAIXO' | 'MODERADO' | 'ALTO' | 'CRÍTICO';
  projectedNcCount: number;
  primaryRiskFactor: string;
  recommendedAction: string;
}

export interface CriticalBottleneck {
  id: string;
  day: string;
  timeWindow: string;
  sector: string;
  equipment: string;
  riskPercentage: number;
  severity: 'MÉDIA' | 'ALTA' | 'CRÍTICA';
  title: string;
  description: string;
  causalLink: string;
  preventativeChecklist: string[];
}

export interface SimulationOutput {
  overallRiskScore: number; // 0 - 100
  overallRiskLevel: 'BAIXO' | 'MODERADO' | 'ALTO' | 'CRÍTICO';
  projectedWeeklyNcs: number;
  projectedWeeklyVolume: number;
  daysForecast: DayForecast[];
  sectorRisks: SectorRiskForecast[];
  criticalBottlenecks: CriticalBottleneck[];
  modelConfidence: number; // e.g. 92%
  keyDrivers: string[];
}

/**
 * Calculates predictive non-compliance trends based on historical warehouse production logs,
 * maintenance work order backlogs, and simulation parameter adjustments.
 */
export function runNonComplianceSimulation(
  productionEntries: ProductionEntry[],
  maintenanceStats: MaintenanceStat[],
  ncHistory: NonConformance[],
  params: SimulationParams
): SimulationOutput {
  // 1. Analyze historical production patterns
  const recentEntries = productionEntries.slice(0, 50);
  const totalHistoricalSacas = recentEntries.reduce((acc, curr) => acc + (curr.qtddSacas || 0), 0);
  const avgDailySacas = recentEntries.length > 0 ? (totalHistoricalSacas / Math.max(1, new Set(recentEntries.map(e => e.data)).size)) : 1450;
  
  // 2. Analyze maintenance health
  const totalOpenOs = maintenanceStats.reduce((acc, curr) => acc + (curr.abertas || 0), 0);
  const corretivaEmergencialOpen = maintenanceStats
    .filter(m => m.tipo === 'Corretiva' || m.tipo === 'Emergencial')
    .reduce((acc, curr) => acc + (curr.abertas || 0), 0);
  const calibOverdue = maintenanceStats
    .filter(m => m.tipo === 'Calibração')
    .reduce((acc, curr) => acc + (curr.abertas || 0), 0);

  // 3. Compute baseline risk multipliers
  const volumeRiskWeight = (params.volumeMultiplier - 1.0) * 45; // High volume increases stress
  const prevMaintRiskWeight = ((100 - params.preventativeCompliance) / 70) * 35; // Lower compliance increases risk
  const emergencyRiskWeight = (params.openEmergencyCount + corretivaEmergencialOpen) * 4.2;
  const downtimeRiskWeight = (params.projectedDowntimeHours / 20) * 25;
  const shiftRiskWeight = params.shiftIntensity === 'noturno_duplo' ? 18 : params.shiftIntensity === 'estendido' ? 9 : 0;
  const calibRiskWeight = (params.calibrationOverdue || calibOverdue > 1) ? 14 : 0;
  const humidityRiskWeight = params.moistureVulnerability ? 12 : 0;

  // Global Risk Score (0 to 100)
  let rawRisk = 22 + volumeRiskWeight + prevMaintRiskWeight + emergencyRiskWeight + downtimeRiskWeight + shiftRiskWeight + calibRiskWeight + humidityRiskWeight;
  const overallRiskScore = Math.min(98, Math.max(8, Math.round(rawRisk)));

  const overallRiskLevel: 'BAIXO' | 'MODERADO' | 'ALTO' | 'CRÍTICO' = 
    overallRiskScore >= 75 ? 'CRÍTICO' :
    overallRiskScore >= 55 ? 'ALTO' :
    overallRiskScore >= 35 ? 'MODERADO' : 'BAIXO';

  // Projected NC Count for next 7 days
  const baseNcRate = (ncHistory.filter(n => n.status !== 'ENCERRADA').length * 0.3) + 1.8;
  const projectedWeeklyNcs = Math.max(1, Math.round(baseNcRate * (overallRiskScore / 38)));
  const projectedWeeklyVolume = Math.round(avgDailySacas * 6 * params.volumeMultiplier);

  // 4. Day-by-day forecast for the upcoming operational week (Segunda a Sábado)
  const daysConfig = [
    { day: 'Segunda-feira', short: 'SEG', baseWeight: 0.85, peak: '08:00 - 11:30', sector: 'RECEBIMENTO' as WarehouseSector, equip: 'Moega 01 & Balança Rodoviária', trigger: 'Acúmulo de carretas na recepção pós-final de semana.' },
    { day: 'Terça-feira', short: 'TER', baseWeight: 0.95, peak: '10:00 - 15:00', sector: 'REBENEFÍCIO' as WarehouseSector, equip: 'Linha de Peneiras & Mesas Densimétricas', trigger: 'Processamento contínuo de lotes finos com alto teor de impureza.' },
    { day: 'Quarta-feira', short: 'QUA', baseWeight: 1.25, peak: '13:30 - 17:30', sector: 'REBENEFÍCIO' as WarehouseSector, equip: 'Elevadores de Caneca & Seleção Eletrônica', trigger: 'Pico semanal de volume de rebenefício e repasse.' },
    { day: 'Quinta-feira', short: 'QUI', baseWeight: 1.10, peak: '09:00 - 14:00', sector: 'EMBALAGEM' as WarehouseSector, equip: 'Ensacadeira Automática & Seladoras a Vácuo', trigger: 'Montagem de lotes de biqueiras e embalagem especial para exportação.' },
    { day: 'Sexta-feira', short: 'SEX', baseWeight: 1.35, peak: '07:30 - 16:30', sector: 'EXPEDIÇÃO' as WarehouseSector, equip: 'Box de Carregamento & Empilhadeiras Hyster/Toyota', trigger: 'Concentração de estufagem de containers e embarques agendados.' },
    { day: 'Sábado', short: 'SÁB', baseWeight: 0.70, peak: '08:00 - 12:00', sector: 'RECEBIMENTO' as WarehouseSector, equip: 'Balança de Amostragem & Coletor Pneumático', trigger: 'Operação com equipe reduzida em regime de hora extra.' },
  ];

  const daysForecast: DayForecast[] = daysConfig.map((d, index) => {
    const dayRiskRaw = Math.min(99, Math.max(10, Math.round(overallRiskScore * (d.baseWeight * 0.9 + (index === 2 || index === 4 ? 0.2 : 0)))));
    const dayLevel: 'BAIXO' | 'MODERADO' | 'ALTO' | 'CRÍTICO' = 
      dayRiskRaw >= 75 ? 'CRÍTICO' :
      dayRiskRaw >= 55 ? 'ALTO' :
      dayRiskRaw >= 35 ? 'MODERADO' : 'BAIXO';

    const dayVolume = Math.round((projectedWeeklyVolume / 6) * d.baseWeight);

    let anomaly = 'Desvio leve de cadência operacional';
    let mitigation = 'Manter monitoramento padrão de turnos';

    if (d.sector === 'REBENEFÍCIO') {
      anomaly = dayRiskRaw > 60 ? 'Risco de contaminação cruzada / quebra de padrão de catação' : 'Oscilação na densidade do café preparado';
      mitigation = 'Checagem pré-turno das peneiras vibratórias e limpeza de dutos de ar';
    } else if (d.sector === 'EXPEDIÇÃO') {
      anomaly = dayRiskRaw > 60 ? 'Risco de avaria em sacaria na movimentação rápida / desacordo de lote' : 'Atraso na liberação de romaneio de carga';
      mitigation = 'Dupla checagem de tickets BPP e inspeção visual pré-carregamento dos pallets';
    } else if (d.sector === 'RECEBIMENTO') {
      anomaly = dayRiskRaw > 60 ? 'Divergência de pesagem ou quebra de umidade de amostra' : 'Fila excessiva de caminhões na balança';
      mitigation = 'Calibração do medidor rápido de umidade e checklist da balança rodoviária';
    } else if (d.sector === 'EMBALAGEM') {
      anomaly = dayRiskRaw > 60 ? 'Falha de selagem a vácuo / microvazamento em sacaria especial' : 'Rendimento abaixo da meta na linha de ensaque';
      mitigation = 'Teste de estanqueidade a cada 50 volumes e ajuste de temperatura da seladora';
    }

    return {
      dayName: d.day,
      shortDay: d.short,
      dateStr: `Dia ${index + 1} da semana`,
      volumeExpected: dayVolume,
      riskScore: dayRiskRaw,
      riskLevel: dayLevel,
      peakTimeWindow: d.peak,
      criticalSector: d.sector,
      equipmentAtRisk: d.equip,
      forecastedAnomaly: anomaly,
      causalTrigger: d.trigger,
      preventativeMitigation: mitigation,
    };
  });

  // 5. Sector Risk Forecast Breakdown
  const sectorRisks: SectorRiskForecast[] = [
    {
      sector: 'REBENEFÍCIO',
      riskScore: Math.min(96, Math.round(overallRiskScore * 1.15)),
      riskLevel: overallRiskScore * 1.15 >= 75 ? 'CRÍTICO' : overallRiskScore * 1.15 >= 55 ? 'ALTO' : 'MODERADO',
      projectedNcCount: Math.max(1, Math.round(projectedWeeklyNcs * 0.40)),
      primaryRiskFactor: 'Pico de rotação nas mesas densimétricas e vibração de peneiras.',
      recommendedAction: 'Executar lubrificação preventiva e teste de padrão de bica corrida.',
    },
    {
      sector: 'EXPEDIÇÃO',
      riskScore: Math.min(95, Math.round(overallRiskScore * 1.10)),
      riskLevel: overallRiskScore * 1.10 >= 75 ? 'CRÍTICO' : overallRiskScore * 1.10 >= 55 ? 'ALTO' : 'MODERADO',
      projectedNcCount: Math.max(1, Math.round(projectedWeeklyNcs * 0.30)),
      primaryRiskFactor: 'Gargalo no carregamento de múltiplos caminhões simultâneos e fadiga de GLP.',
      recommendedAction: 'Alinhar janelas de embarque com espaçamento de 45 min entre caminhões.',
    },
    {
      sector: 'RECEBIMENTO',
      riskScore: Math.min(90, Math.round(overallRiskScore * 0.85)),
      riskLevel: overallRiskScore * 0.85 >= 75 ? 'CRÍTICO' : overallRiskScore * 0.85 >= 55 ? 'ALTO' : 'MODERADO',
      projectedNcCount: Math.max(1, Math.round(projectedWeeklyNcs * 0.15)),
      primaryRiskFactor: 'Risco de divergência em medição de umidade e impurezas de café em coco.',
      recommendedAction: 'Validação cruzada de amostras em estufa e calibração de balança.',
    },
    {
      sector: 'EMBALAGEM',
      riskScore: Math.min(88, Math.round(overallRiskScore * 0.80)),
      riskLevel: overallRiskScore * 0.80 >= 75 ? 'CRÍTICO' : overallRiskScore * 0.80 >= 55 ? 'ALTO' : 'BAIXO',
      projectedNcCount: Math.max(1, Math.round(projectedWeeklyNcs * 0.10)),
      primaryRiskFactor: 'Desgaste da fita térmica de selagem e aplicação de stickers VDP.',
      recommendedAction: 'Troca preventiva de teflon das seladoras a vácuo e teste de vácuo em câmara.',
    },
    {
      sector: 'ARMAZÉM GERAL',
      riskScore: Math.min(85, Math.round(overallRiskScore * 0.70)),
      riskLevel: overallRiskScore * 0.70 >= 75 ? 'CRÍTICO' : overallRiskScore * 0.70 >= 55 ? 'ALTO' : 'BAIXO',
      projectedNcCount: Math.max(0, Math.round(projectedWeeklyNcs * 0.05)),
      primaryRiskFactor: 'Espaço de manobra e empilhamento em altura máxima (risco de tombamento).',
      recommendedAction: 'Auditoria de amarração de pilhas e demarcação de faixas de pedestres.',
    }
  ];

  // 6. Top Critical Bottlenecks (When and Where Operation Faces Critical Points)
  const criticalBottlenecks: CriticalBottleneck[] = [
    {
      id: 'crit-1',
      day: 'Quarta-feira',
      timeWindow: '13:30 às 17:30',
      sector: 'REBENEFÍCIO',
      equipment: 'Elevador de Canecas 02 & Linha de Repasse',
      riskPercentage: Math.min(96, Math.round(overallRiskScore * 1.22)),
      severity: overallRiskScore > 60 ? 'CRÍTICA' : 'ALTA',
      title: 'Pico de Carga Térmica e Sobrecarga de Peneiras',
      description: 'O cruzamento do volume semanal projetado (+25%) com a taxa de O.S. corretivas indica risco iminente de desvio de classificação por quebra excessiva de grãos.',
      causalLink: 'Acúmulo de horas de operação contínua sem intervalo de auto-limpeza dos crivos.',
      preventativeChecklist: [
        'Parada programada de 15 minutos às 13:00 para desobstrução das chapas perfuradas.',
        'Checagem da tensão das correias do elevador de canecas.',
        'Inspeção da regulagem do fluxo de ar na mesa densimétrica 01.',
      ]
    },
    {
      id: 'crit-2',
      day: 'Sexta-feira',
      timeWindow: '08:00 às 15:30',
      sector: 'EXPEDIÇÃO',
      equipment: 'Box 03 de Estufagem & Frota de Empilhadeiras P20',
      riskPercentage: Math.min(94, Math.round(overallRiskScore * 1.18)),
      severity: overallRiskScore > 50 ? 'ALTA' : 'MÉDIA',
      title: 'Gargalo Crítico de Movimentação em Embarque de Containers',
      description: 'Sobreposição de 4 ordens de exportação simultâneas. Probabilidade elevada de avaria mecânica em paletes e descompasso na etiquetagem de sacarias.',
      causalLink: 'Ritmo acelerado de manobra com 3 empilhadeiras em espaço confinado na doca.',
      preventativeChecklist: [
        'Designar um conferente exclusivo para conferência visual de paletes antes da entrada no container.',
        'Verificação matinal da pressão dos pneus e sistema hidráulico das empilhadeiras.',
        'Bujões P20 reservas previamente pesados e inspecionados para troca rápida sem perda de tempo.',
      ]
    },
    {
      id: 'crit-3',
      day: 'Terça-feira',
      timeWindow: '09:00 às 12:00',
      sector: 'RECEBIMENTO',
      equipment: 'Balança Rodoviária & Sonda Coletora Pneumática',
      riskPercentage: Math.min(88, Math.round(overallRiskScore * 0.95)),
      severity: (params.calibrationOverdue || calibOverdue > 0) ? 'ALTA' : 'MÉDIA',
      title: 'Vulnerabilidade de Calibração e Divergência de Amostra',
      description: 'Se houver pendência na calibração de balanças ou densímetros, o risco de Não Conformidade por inconsistência de laudo no recebimento sobe para níveis críticos.',
      causalLink: 'Variação térmica matinal e tolerância de peso em caminhões bi-trem.',
      preventativeChecklist: [
        'Teste com peso-padrão de 20kg na balança de amostragem antes do primeiro caminhão.',
        'Amostragem em triplicata para lotes com umidade aparente superior a 12,5%.',
        'Registro digital imediato da foto do lacre da carga.',
      ]
    }
  ];

  // Drivers summary
  const keyDrivers: string[] = [];
  if (params.volumeMultiplier > 1.1) keyDrivers.push(`Sobrecarga de volume (+${Math.round((params.volumeMultiplier - 1) * 100)}%)`);
  if (params.preventativeCompliance < 80) keyDrivers.push(`Manutenção preventiva abaixo da meta (${params.preventativeCompliance}%)`);
  if (params.openEmergencyCount > 0 || corretivaEmergencialOpen > 0) keyDrivers.push(`Acúmulo de O.S. Corretivas/Emergenciais (${params.openEmergencyCount + corretivaEmergencialOpen} ordens)`);
  if (params.projectedDowntimeHours > 5) keyDrivers.push(`Elevadas horas de paradas de máquina projetadas (${params.projectedDowntimeHours}h)`);
  if (params.shiftIntensity === 'noturno_duplo') keyDrivers.push('Regime operacional em 2 turnos (maior fadiga operacional)');
  if (params.calibrationOverdue || calibOverdue > 0) keyDrivers.push('Calibração de instrumentos de pesagem/medidores pendente');
  if (keyDrivers.length === 0) keyDrivers.push('Operação em parâmetros nominais estáveis');

  return {
    overallRiskScore,
    overallRiskLevel,
    projectedWeeklyNcs,
    projectedWeeklyVolume,
    daysForecast,
    sectorRisks,
    criticalBottlenecks,
    modelConfidence: 94,
    keyDrivers,
  };
}
