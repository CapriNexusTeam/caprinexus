import {
  CargoMovementRecord,
  ServicePriceItem,
  DayWeeklySummary,
  WeeklyCalculationResult
} from './types';
import { MASTER_PRICE_TABLE, CURRENT_GUARANTEED_DAILY_RATE } from './mockData';

export const formatCurrency = (val: number): string => {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(val || 0);
};

export const formatNumber = (val: number): string => {
  return new Intl.NumberFormat('pt-BR', {
    maximumFractionDigits: 2
  }).format(val || 0);
};

export const getDayOfWeekLabel = (dateStr: string): string => {
  if (!dateStr) return '';
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const dayIndex = date.getDay();
  const days = [
    'Domingo',
    'Segunda-feira',
    'Terça-feira',
    'Quarta-feira',
    'Quinta-feira',
    'Sexta-feira',
    'Sábado'
  ];
  return days[dayIndex] || '';
};

export const formatDateBr = (dateStr: string): string => {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return dateStr;
};

// Obter os dias de uma semana de Segunda a Sexta (ou Sábado) baseando-se em uma data de referência
export const getWeekDaysRange = (referenceDateStr: string, includeSaturday: boolean = false): string[] => {
  const [year, month, day] = referenceDateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  const dayOfWeek = date.getDay(); // 0 is Sun, 1 is Mon...
  
  // Distância até segunda-feira (se domingo, recua 6 dias)
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(date);
  monday.setDate(date.getDate() + diffToMonday);

  const daysCount = includeSaturday ? 6 : 5;
  const result: string[] = [];

  for (let i = 0; i < daysCount; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    result.push(`${yyyy}-${mm}-${dd}`);
  }

  return result;
};

// Calcula a Apuração Semanal (Grade RESULTADO)
export const calculateWeeklyResult = (
  records: CargoMovementRecord[],
  weekDays: string[],
  guaranteedDailyRate: number = CURRENT_GUARANTEED_DAILY_RATE,
  priceTable: ServicePriceItem[] = MASTER_PRICE_TABLE,
  selectedYear: 2021 | 2022 | 2023 | 2024 | 2025 | 2026 = 2026
): WeeklyCalculationResult => {
  let totalProductionWeekly = 0;
  let totalComplementWeekly = 0;
  let totalGeneralWeekly = 0;
  let totalWorkersDaysWeekly = 0;
  let totalVolumeMovementWeekly = 0;

  const daysSummary: DayWeeklySummary[] = weekDays.map(dateStr => {
    const dayOfWeek = getDayOfWeekLabel(dateStr);
    const formattedDate = formatDateBr(dateStr);

    // Registros deste dia
    const dayRecords = records.filter(r => r.date === dateStr);

    // Contagem de colaboradores do dia (máximo informado nos apontamentos do dia ou soma dos postos distintos)
    // Na planilha, a regra de piso calcula a quantidade de colaboradores que trabalharam no dia
    const totalWorkersOnDay = dayRecords.reduce((max, r) => Math.max(max, r.collaboratorsCount || 0), 0);
    totalWorkersDaysWeekly += totalWorkersOnDay;

    let dayProduction = 0;

    // Calcular por cada tipo de serviço cadastrado
    const items = priceTable.map(srv => {
      const srvRecords = dayRecords.filter(r => r.serviceCode === srv.code);
      const qtySum = srvRecords.reduce((acc, curr) => acc + (Number(curr.quantity) || 0), 0);
      const unitPrice = srv.prices[selectedYear] || 0;
      const totalSrv = qtySum * unitPrice;

      dayProduction += totalSrv;
      totalVolumeMovementWeekly += qtySum;

      return {
        serviceCode: srv.code,
        serviceName: srv.name,
        unit: srv.unit,
        unitPrice,
        quantity: qtySum,
        total: totalSrv
      };
    });

    const guaranteedDailyFloor = totalWorkersOnDay * guaranteedDailyRate;
    // Se a produção for menor que o piso garantido do número de trabalhadores, gera complemento
    const dailyComplement = dayProduction > 0 && totalWorkersOnDay > 0
      ? Math.max(0, guaranteedDailyFloor - dayProduction)
      : (totalWorkersOnDay > 0 && dayProduction === 0 ? guaranteedDailyFloor : 0);

    const totalDayAmount = dayProduction + dailyComplement;

    totalProductionWeekly += dayProduction;
    totalComplementWeekly += dailyComplement;
    totalGeneralWeekly += totalDayAmount;

    return {
      date: dateStr,
      dayOfWeek,
      formattedDate,
      items,
      totalProduction: dayProduction,
      totalWorkersOnDay,
      guaranteedDailyFloor,
      dailyComplement,
      totalDayAmount
    };
  });

  const startDate = weekDays[0] || '';
  const endDate = weekDays[weekDays.length - 1] || '';
  const weekIdentifier = startDate && endDate
    ? `${formatDateBr(startDate)} a ${formatDateBr(endDate)}`
    : 'Semana Selecionada';

  return {
    weekIdentifier,
    startDate,
    endDate,
    days: daysSummary,
    totalProductionWeekly,
    totalComplementWeekly,
    totalGeneralWeekly,
    totalWorkersDaysWeekly,
    totalVolumeMovementWeekly
  };
};

// Gerador de Texto Formatado de E-mail
export const generateWeeklyEmailText = (
  weeklyResult: WeeklyCalculationResult,
  senderName: string = 'Supervisão de Armazém & Operações'
): string => {
  const { weekIdentifier, days, totalProductionWeekly, totalComplementWeekly, totalGeneralWeekly, totalWorkersDaysWeekly } = weeklyResult;

  let text = `Prezados, bom dia.\n\n`;
  text += `Segue a apuração semanal para pagamento da equipe terceirizada de movimentação de carga e descarga da Capricornio Coffees (Formulário F_060):\n\n`;
  text += `📅 PERÍODO DE APURAÇÃO: ${weekIdentifier}\n`;
  text += `──────────────────────────────────────────────────────────\n`;
  text += `RESUMO DIÁRIO:\n\n`;

  days.forEach(day => {
    text += `• ${day.dayOfWeek} (${day.formattedDate}):\n`;
    text += `   - Colaboradores no dia: ${day.totalWorkersOnDay} homem(ns)\n`;
    text += `   - Produção por volume: ${formatCurrency(day.totalProduction)}\n`;
    if (day.dailyComplement > 0) {
      text += `   - Complemento de Diária Mínima: ${formatCurrency(day.dailyComplement)}\n`;
    }
    text += `   - Total a Pagar do Dia: ${formatCurrency(day.totalDayAmount)}\n\n`;
  });

  text += `──────────────────────────────────────────────────────────\n`;
  text += `📊 CONSOLIDAÇÃO SEMANAL:\n`;
  text += `• Total por Produção (Peça/Volume): ${formatCurrency(totalProductionWeekly)}\n`;
  text += `• Total Complemento de Diárias (Piso): ${formatCurrency(totalComplementWeekly)}\n`;
  text += `• Total Homem-Dia no Período: ${totalWorkersDaysWeekly} diárias\n`;
  text += `💰 VALOR TOTAL A PAGAR: ${formatCurrency(totalGeneralWeekly)}\n\n`;
  text += `Todos os apontamentos foram conferidos com as respectivas etiquetas físicas assinadas em campo na doca.\n`;
  text += `Ficamos no aguardo da aprovação para liberação do pagamento ao fornecedor.\n\n`;
  text += `Atenciosamente,\n`;
  text += `${senderName}\n`;
  text += `Capricornio Coffees • Armazém e Logística`;

  return text;
};

// Exportar registros para CSV
export const exportCargoRecordsToCsv = (records: CargoMovementRecord[]) => {
  const headers = [
    'ID',
    'Data',
    'Dia da Semana',
    'Setor',
    'Código Serviço',
    'Descrição do Serviço',
    'Quantidade',
    'Unidade',
    'Valor Unitário (R$)',
    'Valor Total (R$)',
    'Nº Colaboradores',
    'Após 17h',
    'Etiqueta Origem',
    'Nomes dos Diaristas',
    'Supervisor',
    'Observações'
  ];

  const rows = records.map(r => [
    r.id,
    r.date,
    r.dayOfWeek || '',
    r.sector || '',
    r.serviceCode,
    `"${(r.serviceName || '').replace(/"/g, '""')}"`,
    r.quantity,
    r.unit,
    r.unitPrice.toFixed(2),
    r.totalPrice.toFixed(2),
    r.collaboratorsCount,
    r.isAfter17h ? 'SIM' : 'NÃO',
    r.ticketOriginNumber || '',
    `"${(r.workerNames || '').replace(/"/g, '""')}"`,
    `"${(r.supervisorName || '').replace(/"/g, '""')}"`,
    `"${(r.observations || '').replace(/"/g, '""')}"`
  ]);

  const csvContent =
    'data:text/csv;charset=utf-8,\uFEFF' +
    [headers.join(';'), ...rows.map(e => e.join(';'))].join('\n');

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute('download', `movimentacao_carga_registros_${new Date().toISOString().split('T')[0]}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
