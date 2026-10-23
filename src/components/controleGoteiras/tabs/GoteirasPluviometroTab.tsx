// src/components/controleGoteiras/tabs/GoteirasPluviometroTab.tsx
// Aba de Gestão Pluviométrica, Previsão do Tempo com Localização e Cruzamento Analítico Chuva x Goteiras

import React, { useState, useEffect, useMemo } from 'react';
import { 
  CloudRain, 
  Droplets, 
  Sun, 
  SunMedium,
  CloudSun,
  Cloud, 
  CloudFog,
  CloudDrizzle,
  CloudLightning,
  Calendar, 
  CalendarDays,
  Clock, 
  MapPin, 
  Search, 
  Plus, 
  AlertTriangle, 
  CheckCircle2, 
  ShieldCheck, 
  ShieldAlert, 
  TrendingUp, 
  BarChart3, 
  Layers, 
  Filter, 
  Trash2, 
  Edit3, 
  RefreshCw, 
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Info,
  X,
  Wind,
  BellRing,
  Send,
  FileText
} from 'lucide-react';
import { 
  PluviometroRegistro, 
  GoteiraRecord, 
  PrevisaoClimaAtual, 
  PrevisaoClimaDia, 
  CruzamentoChuvaGoteiraItem,
  IntensidadeChuva,
  GoteiraLogAcao
} from '../types';
import { weatherService, LocalizacaoUnidade, DEFAULT_LOCALIZACAO, WeatherProvider } from '../../../services/weatherService';
import { weatherAlertService } from '../../../services/weatherAlertService';
import { NovoRegistroChuvaModal } from '../components/NovoRegistroChuvaModal';
import { GoteirasAlertasWhatsAppModal } from '../components/GoteirasAlertasWhatsAppModal';
import { GoteirasSenhaModal } from '../components/GoteirasSenhaModal';
import { GoteirasPluviometroRelatorioModal } from '../components/GoteirasPluviometroRelatorioModal';
import { OutlookCalendarView } from '../../common/OutlookCalendar/OutlookCalendarView';
import { OutlookCalendarEvent, OutlookCalendarCategory } from '../../common/OutlookCalendar/types';
import { useNotify } from '../../../context/NotificationContext';
import { 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid, 
  Legend,
  ComposedChart
} from 'recharts';

export type SubVisaoPluv = 'registros' | 'previsao' | 'cruzamento';

interface GoteirasPluviometroTabProps {
  registrosPluv: PluviometroRegistro[];
  recordsGoteiras: GoteiraRecord[];
  onAddPluv: (registro: Omit<PluviometroRegistro, 'id'> & { id?: string }) => Promise<void>;
  onUpdatePluv: (id: string, registro: Partial<PluviometroRegistro>) => Promise<void>;
  onDeletePluv: (id: string) => Promise<void>;
  isLoadingPluv?: boolean;
  onRegistrarLog?: (acao: GoteiraLogAcao, titulo: string, goteiraId?: string, detalhes?: any) => Promise<void>;
  onSubVisaoChange?: (visao: SubVisaoPluv) => void;
}

export const GoteirasPluviometroTab: React.FC<GoteirasPluviometroTabProps> = ({
  registrosPluv,
  recordsGoteiras,
  onAddPluv,
  onUpdatePluv,
  onDeletePluv,
  isLoadingPluv = false,
  onRegistrarLog,
  onSubVisaoChange
}) => {
  const { notify } = useNotify();

  // Sub-visão ativa da aba
  const [subVisao, setSubVisao] = useState<SubVisaoPluv>('registros');
  const [isRelatorioModalOpen, setIsRelatorioModalOpen] = useState(false);

  const handleSelectSubVisao = (visao: SubVisaoPluv) => {
    setSubVisao(visao);
    if (onSubVisaoChange) {
      onSubVisaoChange(visao);
    }
  };

  // Modal de Apontamento
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<PluviometroRegistro | null>(null);

  // Modal de Senha Mestre de Autorização
  const [senhaModalConfig, setSenhaModalConfig] = useState<{
    isOpen: boolean;
    acaoNome: string;
    descricao?: string;
    onSuccess: () => void | Promise<void>;
  }>({
    isOpen: false,
    acaoNome: '',
    onSuccess: () => {}
  });

  // Formatador amigável de duração de chuva (horas decimais -> horas e minutos)
  const formatarDuracaoChuva = (horas?: number): string => {
    if (horas === undefined || horas === null || isNaN(horas) || horas <= 0) return '—';
    const totalMinutos = Math.round(horas * 60);
    if (totalMinutos < 60) {
      return `${totalMinutos} min`;
    }
    const h = Math.floor(totalMinutos / 60);
    const m = totalMinutos % 60;
    if (m === 0) {
      return `${h}h`;
    }
    return `${h}h ${m}min`;
  };

  // Estados de Previsão Meteorológica com carga instantânea (0ms)
  const [provedorClima, setProvedorClima] = useState<WeatherProvider>(() => 'meteoblue');
  const [isRadarModalOpen, setIsRadarModalOpen] = useState(false);
  const [isAlertasModalOpen, setIsAlertasModalOpen] = useState(false);
  const [localizacaoAtual, setLocalizacaoAtual] = useState<LocalizacaoUnidade>(() => weatherService.getLocalizacao());
  const [previsao, setPrevisao] = useState<PrevisaoClimaAtual | null>(() => weatherService.getCachedPrevisao(undefined, 'meteoblue'));
  const [isLoadingPrevisao, setIsLoadingPrevisao] = useState<boolean>(() => !weatherService.getCachedPrevisao(undefined, 'meteoblue'));
  const [modoPrevisao, setModoPrevisao] = useState<'7dias' | 'calendario'>('7dias');
  const [selectedDiaCalendario, setSelectedDiaCalendario] = useState<PrevisaoClimaDia | null>(null);

  // Filtro de Mês e Ano para Acúmulo do Mês e Tabela de Registros (Item 2)
  const [mesAnoFiltro, setMesAnoFiltro] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  // Filtro de Data para a Matriz de Impacto (Item 17)
  const [filtroDataMatriz, setFiltroDataMatriz] = useState<string>('');

  // Formatador de Mês/Ano amigável (ex: "Agosto de 2026")
  const getMesAnoFormatado = (mesAno: string) => {
    if (!mesAno || !mesAno.includes('-')) return '';
    const [ano, mes] = mesAno.split('-').map(Number);
    const d = new Date(ano, mes - 1, 1);
    return d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  };

  // Avaliação automática de alertas meteorológicos preventivos (Hoje, Amanhã e Fim de Semana)
  const alertaMeteorologico = useMemo(() => {
    if (!previsao) return null;
    return weatherAlertService.avaliarRisco(previsao, localizacaoAtual);
  }, [previsao, localizacaoAtual]);

  // Estrutura de dados para o Calendário Mensal Completo
  const calendarioMensalData = useMemo(() => {
    const dias = previsao?.diasMes || [];
    if (dias.length === 0) return { paddingStart: 0, dias: [] };

    const primeiroDia = dias[0];
    if (!primeiroDia?.data || typeof primeiroDia.data !== 'string' || !primeiroDia.data.includes('-')) return { paddingStart: 0, dias: [] };
    const [ano, mes, dia] = primeiroDia.data.split('-').map(Number);
    const dateObj = new Date(ano, mes - 1, dia);
    const paddingStart = isNaN(dateObj.getTime()) ? 0 : dateObj.getDay(); // 0 = Dom, 1 = Seg, etc.

    return {
      paddingStart,
      dias
    };
  }, [previsao?.diasMes]);

  // Métricas do Mês para o Calendário
  const resumoMensal = useMemo(() => {
    const dias = previsao?.diasMes || [];
    const totalDias = dias.length;
    const diasSeguros = dias.filter(d => d.janelaManutencao === 'IDEAL').length;
    const diasAtencao = dias.filter(d => d.janelaManutencao === 'ATENCAO').length;
    const diasRisco = dias.filter(d => d.janelaManutencao === 'RISCO_CHUVA').length;
    const totalChuvaMm = dias.reduce((acc, d) => acc + (Number(d.precipitacaoMm) || 0), 0).toFixed(1);

    return {
      totalDias,
      diasSeguros,
      diasAtencao,
      diasRisco,
      totalChuvaMm
    };
  }, [previsao?.diasMes]);

  // Categorias do Calendário Empresarial Outlook
  const outlookCategories: OutlookCalendarCategory[] = useMemo(() => [
    {
      id: 'medicao_real',
      name: 'Medição Real Pluviômetro (mm)',
      color: 'blue',
      bgClass: 'bg-blue-500/10 dark:bg-blue-900/30',
      borderClass: 'border-blue-500',
      textClass: 'text-blue-700 dark:text-blue-300',
      dotClass: 'bg-blue-500'
    },
    {
      id: 'previsao_chuva',
      name: 'Previsão Meteorológica',
      color: 'cyan',
      bgClass: 'bg-cyan-500/10 dark:bg-cyan-900/30',
      borderClass: 'border-cyan-500',
      textClass: 'text-cyan-700 dark:text-cyan-300',
      dotClass: 'bg-cyan-500'
    },
    {
      id: 'alerta_severo',
      name: 'Alerta Severo / Tempestade',
      color: 'amber',
      bgClass: 'bg-amber-500/10 dark:bg-amber-900/30',
      borderClass: 'border-amber-500',
      textClass: 'text-amber-700 dark:text-amber-300',
      dotClass: 'bg-amber-500'
    },
    {
      id: 'goteira_ocorrencia',
      name: 'Ponto / Vistoria de Goteira',
      color: 'rose',
      bgClass: 'bg-rose-500/10 dark:bg-rose-900/30',
      borderClass: 'border-rose-500',
      textClass: 'text-rose-700 dark:text-rose-300',
      dotClass: 'bg-rose-500'
    }
  ], []);

  // Eventos estruturados para o Calendário Outlook
  const outlookEvents: OutlookCalendarEvent[] = useMemo(() => {
    const list: OutlookCalendarEvent[] = [];

    // 1. Medições reais do pluviômetro no histórico
    registrosPluv.forEach(r => {
      if (!r.data) return;
      list.push({
        id: `pluv_${r.id}`,
        title: `💧 ${r.volumeMm} mm medidos`,
        subtitle: `Pluviômetro Central ${r.hora ? `(${r.hora})` : ''}`,
        date: r.data,
        startTime: r.hora || '08:00',
        categoryId: 'medicao_real',
        categoryLabel: 'Pluviômetro',
        location: r.unidade || 'Armazém Central',
        responsible: r.responsavel || 'Equipe TALOS',
        statusBadge: {
          text: `${r.volumeMm} mm`,
          variant: r.volumeMm >= 25 ? 'danger' : r.volumeMm >= 8 ? 'warning' : 'info'
        },
        details: [
          { label: 'Volume Medido', value: `${r.volumeMm} mm` },
          { label: 'Intensidade', value: r.intensidade || 'Chuva' },
          { label: 'Horário da Leitura', value: r.hora || '08:00' },
          { label: 'Observações', value: r.observacoes || 'Nenhuma' }
        ],
        rawItem: r
      });
    });

    // 2. Previsão de Chuva dos dias da API Open-Meteo / Cache
    const diasPrevisao = previsao?.diasMes || previsao?.dias || [];
    diasPrevisao.forEach(dia => {
      if (!dia.data) return;
      const mm = Number(dia.precipitacaoMm) || 0;
      if (mm > 0 || dia.probabilidadeChuvaPercent >= 20 || dia.janelaManutencao === 'RISCO_CHUVA') {
        const isRisco = dia.janelaManutencao === 'RISCO_CHUVA';
        const janelaDesc = dia.janelaHorariaChuva && dia.janelaHorariaChuva !== 'Sem chuva prevista'
          ? ` • Horário: ${dia.janelaHorariaChuva}`
          : '';

        list.push({
          id: `prev_${dia.data}`,
          title: `🌧️ ${dia.precipitacaoMm} mm (${dia.probabilidadeChuvaPercent}%)`,
          subtitle: `${dia.descricaoClima}${janelaDesc}`,
          date: dia.data,
          startTime: dia.horarioInicioChuva || '00:00',
          endTime: dia.horarioTerminoChuva || '23:59',
          categoryId: isRisco ? 'alerta_severo' : 'previsao_chuva',
          categoryLabel: isRisco ? 'Alerta Risco' : 'Previsão',
          location: localizacaoAtual.cidade,
          statusBadge: {
            text: isRisco ? 'Risco Chuva' : `${dia.precipitacaoMm} mm`,
            variant: isRisco ? 'danger' : mm >= 10 ? 'warning' : 'info'
          },
          details: [
            { label: 'Volume Estimado', value: `${dia.precipitacaoMm} mm` },
            { label: 'Probabilidade', value: `${dia.probabilidadeChuvaPercent}%` },
            { label: 'Condição', value: dia.descricaoClima },
            { label: 'Janela Provável de Chuva', value: dia.janelaHorariaChuva || 'Acompanhar' },
            { label: 'Temperaturas', value: `${dia.temperaturaMax}°C / ${dia.temperaturaMin}°C` },
            { label: 'Segurança NR-35', value: dia.janelaManutencao === 'IDEAL' ? 'Trabalho em altura seguro' : 'Trabalho em telhado suspenso' }
          ],
          rawItem: dia
        });
      }
    });

    // 3. Registros de Goteiras
    recordsGoteiras.forEach(g => {
      const dataGoteira = g.dataVerificacao || g.dataSolicitacao || g.dataManutencao;
      if (!dataGoteira || typeof dataGoteira !== 'string') return;
      const dataIso = dataGoteira.includes('T') ? dataGoteira.split('T')[0] : dataGoteira;
      const isConcluido = g.status === 'Concluído';

      list.push({
        id: `got_${g.id}`,
        title: `⚠️ ${g.localRua} • ${g.numeroTerca}`,
        subtitle: `${g.quadradoPosicao ? `Posição: ${g.quadradoPosicao} • ` : ''}Status: ${g.status}`,
        date: dataIso,
        categoryId: 'goteira_ocorrencia',
        categoryLabel: 'Goteira',
        location: `${g.localRua} - ${g.numeroTerca}`,
        responsible: g.tecnicos && g.tecnicos.length > 0 ? g.tecnicos.join(', ') : 'Manutenção',
        statusBadge: {
          text: g.status,
          variant: isConcluido ? 'success' : g.status === 'Em Andamento' ? 'warning' : 'danger'
        },
        details: [
          { label: 'Local / Rua', value: g.localRua },
          { label: 'Número da Terça', value: g.numeroTerca },
          { label: 'Posição / Quadrado', value: g.quadradoPosicao || 'N/A' },
          { label: 'Status do Reparo', value: g.status },
          { label: 'Prioridade', value: g.prioridade },
          { label: 'Técnicos', value: g.tecnicos?.join(', ') || 'Não informado' },
          { label: 'Observações', value: g.observacoes || 'N/A' }
        ],
        rawItem: g
      });
    });

    return list;
  }, [registrosPluv, previsao?.diasMes, previsao?.dias, recordsGoteiras, localizacaoAtual.cidade]);

  // Helper para nome do dia da semana
  const getDiaSemanaExtenso = (dateStr: string): string => {
    try {
      if (!dateStr || typeof dateStr !== 'string' || !dateStr.includes('-')) return 'Dia';
      const [y, m, d] = dateStr.split('-').map(Number);
      const date = new Date(y, m - 1, d);
      const dias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
      return dias[date.getDay()] || 'Dia';
    } catch {
      return 'Dia';
    }
  };

  // Manipulador de clique em evento no Calendário Outlook (Modal Único Unificado)
  const handleOutlookEventClick = (event: OutlookCalendarEvent) => {
    if (event.categoryId === 'medicao_real' && event.rawItem) {
      setEditingRecord(event.rawItem as PluviometroRegistro);
      setIsModalOpen(true);
    } else if (event.categoryId === 'goteira_ocorrencia' && event.rawItem) {
      const g = event.rawItem as GoteiraRecord;
      const targetDate = g.dataVerificacao || g.dataSolicitacao || event.date;
      const diaCorrespondente = previsao?.diasMes?.find(d => d.data === targetDate) || previsao?.dias?.find(d => d.data === targetDate);
      if (diaCorrespondente) {
        setSelectedDiaCalendario(diaCorrespondente);
      } else if (targetDate) {
        setSelectedDiaCalendario({
          data: targetDate,
          diaSemana: getDiaSemanaExtenso(targetDate),
          temperaturaMax: 28,
          temperaturaMin: 18,
          precipitacaoMm: 0,
          probabilidadeChuvaPercent: 0,
          codigoClima: 1,
          descricaoClima: 'Registro de Ocorrência',
          iconeClima: 'Cloud',
          janelaManutencao: 'IDEAL',
          alertaMensagem: `Ocorrência registrada no armazém: ${g.localRua} - ${g.numeroTerca} (${g.status})`,
          janelaHorariaChuva: 'Sem chuva prevista'
        });
      }
    } else if (event.categoryId === 'previsao_chuva' && event.rawItem) {
      setSelectedDiaCalendario(event.rawItem as PrevisaoClimaDia);
    } else if (event.rawItem && (event.rawItem as PrevisaoClimaDia).data) {
      setSelectedDiaCalendario(event.rawItem as PrevisaoClimaDia);
    } else if (event.date) {
      const diaCorrespondente = previsao?.diasMes?.find(d => d.data === event.date) || previsao?.dias?.find(d => d.data === event.date);
      if (diaCorrespondente) {
        setSelectedDiaCalendario(diaCorrespondente);
      } else {
        setSelectedDiaCalendario({
          data: event.date,
          diaSemana: getDiaSemanaExtenso(event.date),
          temperaturaMax: 28,
          temperaturaMin: 18,
          precipitacaoMm: 0,
          probabilidadeChuvaPercent: 0,
          codigoClima: 1,
          descricaoClima: 'Consulta de Data',
          iconeClima: 'Cloud',
          janelaManutencao: 'IDEAL',
          alertaMensagem: 'Sem alertas meteorológicos cadastrados para esta data.',
          janelaHorariaChuva: 'Sem chuva prevista'
        });
      }
    }
  };
  
  // Busca de Localização / Cidades
  const [isEditingLocation, setIsEditingLocation] = useState(false);
  const [searchCidadeQuery, setSearchCidadeQuery] = useState('');
  const [cidadesSugeridas, setCidadesSugeridas] = useState<LocalizacaoUnidade[]>([]);
  const [isSearchingCities, setIsSearchingCities] = useState(false);

  // Carrega previsão do tempo na montagem ou ao alterar localização / provedor
  useEffect(() => {
    carregarPrevisao(localizacaoAtual, provedorClima);
  }, [localizacaoAtual]);

  const carregarPrevisao = async (loc: LocalizacaoUnidade, provOverride?: WeatherProvider) => {
    const prov = provOverride || provedorClima;
    const cached = weatherService.getCachedPrevisao(loc, prov);
    if (cached) {
      setPrevisao(cached);
    } else {
      setIsLoadingPrevisao(true);
    }
    try {
      const data = await weatherService.getPrevisao(loc, prov);
      setPrevisao(data);
    } catch (err: any) {
      console.warn('Erro ao carregar previsão:', err);
    } finally {
      setIsLoadingPrevisao(false);
    }
  };

  const handleTrocarProvedor = (prov: WeatherProvider) => {
    if (prov === provedorClima) return;
    weatherService.setProvider(prov);
    setProvedorClima(prov);
    carregarPrevisao(localizacaoAtual, prov);
    notify.info(`Modelo de previsão alterado para: ${prov === 'windy' ? 'Windy (ECMWF IFS 0.25°)' : 'Meteoblue (Consenso MultiModel)'}`);
  };

  // Busca cidades ao digitar
  const handleSearchCidade = async (query: string) => {
    setSearchCidadeQuery(query);
    if (!query || query.trim().length < 2) {
      setCidadesSugeridas([]);
      return;
    }
    setIsSearchingCities(true);
    try {
      const results = await weatherService.buscarCidades(query);
      setCidadesSugeridas(results);
    } catch (e) {
      console.warn(e);
    } finally {
      setIsSearchingCities(false);
    }
  };

  const handleSelectCidade = (loc: LocalizacaoUnidade) => {
    weatherService.setLocalizacao(loc);
    setLocalizacaoAtual(loc);
    setIsEditingLocation(false);
    setSearchCidadeQuery('');
    setCidadesSugeridas([]);
    notify.success(`Localização definida para: ${loc.nome}`);
  };

  // --- MÉTRICAS E KPIS PLUVIOMÉTRICOS ---
  const kpis = useMemo(() => {
    const now = new Date();
    const todayIso = now.toISOString().split('T')[0];

    // 7 dias atrás
    const seteDiasAtras = new Date(now);
    seteDiasAtras.setDate(seteDiasAtras.getDate() - 7);
    const seteDiasIso = seteDiasAtras.toISOString().split('T')[0];

    let chuvaHoje = 0;
    let chuvaMes = 0;
    let chuvaSemana = 0;
    let maiorPico = 0;
    let diasComChuvaSet = new Set<string>();
    let diasComChuvaMesSet = new Set<string>();

    registrosPluv.forEach(r => {
      const v = Number(r.volumeMm) || 0;
      if (r.data === todayIso) {
        chuvaHoje += v;
      }
      if (r.data && r.data.startsWith(mesAnoFiltro)) {
        chuvaMes += v;
        if (v > 0) {
          diasComChuvaMesSet.add(r.data);
        }
      }
      if (r.data && r.data >= seteDiasIso) {
        chuvaSemana += v;
      }
      if (v > maiorPico) {
        maiorPico = v;
      }
      if (v > 0 && r.data) {
        diasComChuvaSet.add(r.data);
      }
    });

    // Próxima chuva na previsão
    const proximoDiaComChuva = previsao?.dias?.find(d => d.precipitacaoMm > 2 || d.probabilidadeChuvaPercent >= 50);

    return {
      chuvaHoje: Number(chuvaHoje.toFixed(1)),
      chuvaMes: Number(chuvaMes.toFixed(1)),
      chuvaSemana: Number(chuvaSemana.toFixed(1)),
      maiorPico: Number(maiorPico.toFixed(1)),
      diasComChuvaTotal: diasComChuvaSet.size,
      diasComChuvaNoMes: diasComChuvaMesSet.size,
      proximoDiaComChuva
    };
  }, [registrosPluv, previsao, mesAnoFiltro]);

  // Paginação dos apontamentos de pluviometria: até 12 registros por página (Padrão Oficial)
  const [currentPagePluv, setCurrentPagePluv] = useState(1);
  const itemsPerPagePluv = 12;

  useEffect(() => {
    setCurrentPagePluv(1);
  }, [mesAnoFiltro]);

  // Filtro de registros pelo mês selecionado e ordenação estrita do mais recente para o mais antigo (Item 4)
  const registrosPluvFiltrados = useMemo(() => {
    const list = !mesAnoFiltro 
      ? [...registrosPluv] 
      : registrosPluv.filter(r => r.data && r.data.startsWith(mesAnoFiltro));
      
    return list.sort((a, b) => {
      const dataA = (a.data || '') + ' ' + (a.hora || '00:00');
      const dataB = (b.data || '') + ' ' + (b.hora || '00:00');
      return dataB.localeCompare(dataA);
    });
  }, [registrosPluv, mesAnoFiltro]);

  const totalPagesPluv = Math.max(1, Math.ceil(registrosPluvFiltrados.length / itemsPerPagePluv));
  const registrosPluvPaginados = useMemo(() => {
    const start = (currentPagePluv - 1) * itemsPerPagePluv;
    return registrosPluvFiltrados.slice(start, start + itemsPerPagePluv);
  }, [registrosPluvFiltrados, currentPagePluv]);

  // --- DADOS PARA O GRÁFICO HISTÓRICO DE CHUVA ---
  const chartDataHistorico = useMemo(() => {
    // Usar os registros filtrados pelo mês (ou todos se o mês selecionado não tiver dados)
    const baseRegistros = (registrosPluvFiltrados.length > 0) ? registrosPluvFiltrados : registrosPluv;
    const map = new Map<string, number>();

    baseRegistros.forEach(r => {
      const d = r.data;
      if (!d) return;
      const cur = map.get(d) || 0;
      map.set(d, cur + (Number(r.volumeMm) || 0));
    });

    // Ordena por data e pega os últimos 15 eventos
    return Array.from(map.entries())
      .map(([data, volume]) => {
        const [y, m, dia] = (data && typeof data === 'string' && data.includes('-')) ? data.split('-') : ['', '', data || ''];
        return {
          data,
          dataFmt: dia && m ? `${dia}/${m}` : data,
          volume: Number(volume.toFixed(1))
        };
      })
      .sort((a, b) => a.data.localeCompare(b.data))
      .slice(-15);
  }, [registrosPluvFiltrados, registrosPluv]);

  // --- DADOS PARA O CRUZAMENTO ANALÍTICO: CHUVA X GOTEIRAS ---
  const dadosCruzamento = useMemo(() => {
    // Mapeamento de goteiras por data
    const goteirasPorData = new Map<string, { criadas: number; concluidas: number }>();
    recordsGoteiras.forEach(g => {
      const dtVerif = g.dataVerificacao || g.dataSolicitacao;
      if (dtVerif) {
        const cur = goteirasPorData.get(dtVerif) || { criadas: 0, concluidas: 0 };
        cur.criadas += 1;
        goteirasPorData.set(dtVerif, cur);
      }
      if (g.dataManutencao) {
        const cur = goteirasPorData.get(g.dataManutencao) || { criadas: 0, concluidas: 0 };
        cur.concluidas += 1;
        goteirasPorData.set(g.dataManutencao, cur);
      }
    });

    // Mapeamento de chuvas por data
    const chuvasPorData = new Map<string, { mm: number; intens?: IntensidadeChuva; notadas: number }>();
    registrosPluv.forEach(p => {
      if (!p.data) return;
      const cur = chuvasPorData.get(p.data) || { mm: 0, notadas: 0 };
      cur.mm += Number(p.volumeMm) || 0;
      cur.notadas += Number(p.goteirasNotadas) || 0;
      cur.intens = p.intensidade;
      chuvasPorData.set(p.data, cur);
    });

    // Reúne todas as datas únicas com chuva ou com registro de goteiras
    const allDates = new Set<string>();
    chuvasPorData.forEach((_, d) => allDates.add(d));
    goteirasPorData.forEach((_, d) => allDates.add(d));

    const lista: CruzamentoChuvaGoteiraItem[] = [];

    Array.from(allDates).sort().reverse().slice(0, 50).forEach(d => {
      const ch = chuvasPorData.get(d);
      const got = goteirasPorData.get(d);
      const mm = ch ? Number(ch.mm.toFixed(1)) : 0;
      const reportadas = (got?.criadas || 0) + (ch?.notadas || 0);
      const reparadas = got?.concluidas || 0;

      let impactoTelhado: 'NENHUM' | 'LEVE' | 'MODERADO' | 'CRITICO' = 'NENHUM';
      if (mm > 30 || reportadas >= 5) {
        impactoTelhado = 'CRITICO';
      } else if (mm > 15 || reportadas >= 3) {
        impactoTelhado = 'MODERADO';
      } else if (mm > 0 || reportadas > 0) {
        impactoTelhado = 'LEVE';
      }

      const [y, m, dia] = d.split('-');
      lista.push({
        data: d,
        dataFmt: `${dia}/${m}/${y}`,
        chuvaMm: mm,
        intensidadeChuva: ch?.intens,
        goteirasReportadas: reportadas,
        goteirasPendentesNoDia: reportadas, // proxy representativo
        goteirasReparadasNoDia: reparadas,
        impactoTelhado
      });
    });

    return lista;
  }, [registrosPluv, recordsGoteiras]);

  // Filtragem dinâmica por data na Matriz de Impacto (Item 17)
  const dadosCruzamentoFiltrados = useMemo(() => {
    if (!filtroDataMatriz.trim()) return dadosCruzamento;
    const termo = filtroDataMatriz.trim().toLowerCase();
    return dadosCruzamento.filter(item => 
      item.data.toLowerCase().includes(termo) || 
      item.dataFmt.toLowerCase().includes(termo)
    );
  }, [dadosCruzamento, filtroDataMatriz]);

  // KPIs de resumo do cruzamento chuva x goteira (Item 13)
  const kpisCruzamento = useMemo(() => {
    let totalChuvaMm = 0;
    let totalGoteiras = 0;
    let totalReparadas = 0;

    dadosCruzamento.forEach(item => {
      totalChuvaMm += item.chuvaMm || 0;
      totalGoteiras += item.goteirasReportadas || 0;
      totalReparadas += item.goteirasReparadasNoDia || 0;
    });

    return {
      totalChuvaMm: Number(totalChuvaMm.toFixed(1)),
      totalGoteiras,
      totalReparadas
    };
  }, [dadosCruzamento]);

  // --- INDICADORES ANALÍTICOS REALISTAS DE CRUZAMENTO (Item 10) ---
  const analiseCruzamentoAvancada = useMemo(() => {
    // 1. Locais com maior reincidência de goteiras
    const mapaPosicoes = new Map<string, {
      posicao: string;
      local: string;
      terca: string;
      total: number;
      pendentes: number;
      concluidas: number;
    }>();

    recordsGoteiras.forEach(g => {
      const posKey = g.quadradoPosicao 
        ? `${g.localRua || 'Local'} (${g.quadradoPosicao})` 
        : `${g.localRua || 'Local'} - Terça ${g.numeroTerca || 'S/N'}`;
      const cur = mapaPosicoes.get(posKey) || {
        posicao: posKey,
        local: g.localRua || 'Geral',
        terca: g.numeroTerca || '-',
        total: 0,
        pendentes: 0,
        concluidas: 0
      };
      cur.total += 1;
      if (g.status === 'Concluído') cur.concluidas += 1;
      else cur.pendentes += 1;
      mapaPosicoes.set(posKey, cur);
    });

    const locaisReincidentes = Array.from(mapaPosicoes.values())
      .filter(item => item.total >= 1)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

    // 2. Ocorrências em períodos de chuva vs sem chuva
    const datasComChuvaSet = new Set(
      registrosPluv.filter(p => Number(p.volumeMm) > 0).map(p => p.data)
    );

    let goteirasEmDiasChuva = 0;
    let goteirasEmDiasSecos = 0;

    recordsGoteiras.forEach(g => {
      const dt = g.dataVerificacao || g.dataSolicitacao;
      if (dt && datasComChuvaSet.has(dt)) {
        goteirasEmDiasChuva += 1;
      } else {
        goteirasEmDiasSecos += 1;
      }
    });

    // 3. Evolução após intervenções (resolvidas em definitivo vs reincidências)
    const posicoesResolvidasDefinitivas = Array.from(mapaPosicoes.values()).filter(p => p.concluidas > 0 && p.pendentes === 0).length;
    const posicoesComReincidenciaPosManut = Array.from(mapaPosicoes.values()).filter(p => p.concluidas > 0 && p.total > 1).length;

    // 4. Locais que exigem acompanhamento (posições pendentes ou reincidentes ativas)
    const locaisAcompanhamento = Array.from(mapaPosicoes.values())
      .filter(p => p.pendentes > 0)
      .sort((a, b) => b.pendentes - a.pendentes)
      .slice(0, 5);

    return {
      locaisReincidentes,
      goteirasEmDiasChuva,
      goteirasEmDiasSecos,
      totalGoteirasBase: recordsGoteiras.length,
      posicoesResolvidasDefinitivas,
      posicoesComReincidenciaPosManut,
      locaisAcompanhamento
    };
  }, [recordsGoteiras, registrosPluv]);

  // Ícone Meteorológico dinâmico
  const renderWeatherIcon = (iconName: string, size: number = 24, className: string = '') => {
    switch (iconName) {
      case 'Sun':
        return <Sun size={size} className={`text-amber-500 ${className}`} />;
      case 'SunMedium':
        return <SunMedium size={size} className={`text-amber-500 ${className}`} />;
      case 'CloudSun':
        return <CloudSun size={size} className={`text-amber-400 ${className}`} />;
      case 'Cloud':
        return <Cloud size={size} className={`text-slate-400 ${className}`} />;
      case 'CloudFog':
        return <CloudFog size={size} className={`text-slate-400 ${className}`} />;
      case 'CloudDrizzle':
        return <CloudDrizzle size={size} className={`text-cyan-400 ${className}`} />;
      case 'CloudRain':
        return <CloudRain size={size} className={`text-blue-500 ${className}`} />;
      case 'CloudLightning':
        return <CloudLightning size={size} className={`text-purple-500 ${className}`} />;
      default:
        return <Cloud size={size} className={`text-slate-400 ${className}`} />;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* BARRA SUPERIOR DE SUB-NAVEGAÇÃO E KPIS PRINCIPAIS */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 sm:p-6 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
          
          {/* Identificação do Módulo (Item 1) */}
          <div>
            <h2 className="text-lg sm:text-xl font-black uppercase text-slate-900 dark:text-white tracking-tight">
              ESTAÇÃO PLUVIOMÉTRICA E CLIMA
            </h2>
          </div>

          {/* Sub-Abas de Navegação e Ações (Item 2 e Item 6) */}
          <div className="flex flex-wrap items-center gap-2 self-start lg:self-center">
            
            {/* Grupo de Abas com Fundo Sólido e Opaco (Item 2) */}
            <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 dark:bg-slate-800/90 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => handleSelectSubVisao('registros')}
                className={`px-3.5 py-2 rounded-xl text-xs transition-all cursor-pointer flex items-center gap-2 select-none ${
                  subVisao === 'registros'
                    ? 'bg-blue-700 text-white font-black shadow-md border-2 border-blue-600'
                    : 'bg-slate-200/80 dark:bg-slate-700/80 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold border-2 border-transparent'
                }`}
                title="Área destinada aos registros reais de precipitação e demais informações"
              >
                <Droplets size={16} className={subVisao === 'registros' ? 'text-white' : 'text-blue-600 dark:text-blue-400'} />
                <span>Medições</span>
                {registrosPluv.length > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-black ${subVisao === 'registros' ? 'bg-blue-900/60 text-white' : 'bg-slate-300 dark:bg-slate-600 text-slate-800 dark:text-slate-200'}`}>
                    {registrosPluv.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleSelectSubVisao('previsao')}
                className={`px-3.5 py-2 rounded-xl text-xs transition-all cursor-pointer flex items-center gap-2 select-none ${
                  subVisao === 'previsao'
                    ? 'bg-amber-600 text-white font-black shadow-md border-2 border-amber-500'
                    : 'bg-slate-200/80 dark:bg-slate-700/80 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold border-2 border-transparent'
                }`}
                title="Área destinada às informações meteorológicas e à consulta das previsões"
              >
                <Sun size={16} className={subVisao === 'previsao' ? 'text-white' : 'text-amber-500'} />
                <span>Previsão do Tempo</span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectSubVisao('cruzamento')}
                className={`px-3.5 py-2 rounded-xl text-xs transition-all cursor-pointer flex items-center gap-2 select-none ${
                  subVisao === 'cruzamento'
                    ? 'bg-indigo-700 text-white font-black shadow-md border-2 border-indigo-600'
                    : 'bg-slate-200/80 dark:bg-slate-700/80 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 font-bold border-2 border-transparent'
                }`}
                title="Área destinada ao cruzamento de informações entre eventos de chuva e ocorrências de goteiras"
              >
                <TrendingUp size={16} className={subVisao === 'cruzamento' ? 'text-white' : 'text-indigo-600 dark:text-indigo-400'} />
                <span>Chuva × Goteiras</span>
              </button>
            </div>

            {/* Botão GERAR RELATÓRIO PLUVIOMÉTRICO E CLIMA (Item 6 e Item 9) */}
            <button
              type="button"
              onClick={() => setIsRelatorioModalOpen(true)}
              className="px-3.5 py-2.5 rounded-2xl bg-cyan-700 hover:bg-cyan-800 active:scale-95 text-white text-xs font-black transition flex items-center gap-2 shadow-xs cursor-pointer select-none whitespace-nowrap"
              title="Gerar Relatório Pluviométrico Consolidado em PDF ou Excel"
            >
              <FileText size={16} />
              <span>Gerar Relatório</span>
            </button>
          </div>

        </div>

        {/* 4 CARDS DE INDICADORES / KPIS PLUVIOMÉTRICOS */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mt-5">
          
          {/* Card 1: Chuva Hoje */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Chuva Hoje
              </span>
              <Droplets size={16} className="text-blue-500" />
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-black font-mono text-slate-900 dark:text-white">
                {kpis.chuvaHoje}
              </span>
              <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                mm
              </span>
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {kpis.chuvaHoje > 0 ? 'Precipitação registrada hoje' : 'Sem chuva registrada hoje'}
            </span>
          </div>

          {/* Card 2: Acúmulo do Mês com Calendário/Seletor Real de Período (Item 2) */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-1">
              <div className="flex flex-col">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Acúmulo do Mês
                </span>
                <span className="text-xs font-extrabold text-blue-600 dark:text-blue-400 capitalize">
                  {getMesAnoFormatado(mesAnoFiltro) || 'Mês Atual'}
                </span>
              </div>
              <div className="relative">
                <label 
                  className="cursor-pointer px-2.5 py-1 rounded-xl bg-blue-50 dark:bg-slate-700 hover:bg-blue-100 dark:hover:bg-slate-600 text-blue-600 dark:text-blue-300 transition-colors flex items-center gap-1.5 text-xs font-bold border border-blue-200 dark:border-slate-600 shadow-xs"
                  title="Selecionar Mês e Ano no Calendário"
                >
                  <Calendar size={14} className="text-blue-500 shrink-0" />
                  <span className="hidden sm:inline">Mês/Ano</span>
                  <input
                    type="month"
                    value={mesAnoFiltro}
                    onChange={(e) => {
                      if (e.target.value) setMesAnoFiltro(e.target.value);
                    }}
                    className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                  />
                </label>
              </div>
            </div>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-black font-mono text-slate-900 dark:text-white">
                {kpis.chuvaMes}
              </span>
              <span className="text-xs font-bold text-cyan-600 dark:text-cyan-400">
                mm
              </span>
            </div>
            <span className="text-[10px] text-slate-400 block mt-0.5">
              {kpis.diasComChuvaNoMes} {kpis.diasComChuvaNoMes === 1 ? 'dia com chuva' : 'dias com chuva'} no mês selecionado
            </span>
          </div>

          {/* Card 3: Janela de Manutenção de Telhado */}
          <div className={`p-4 rounded-2xl border transition-all ${
            kpis.proximoDiaComChuva
              ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800/60'
              : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800/60'
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Janela de Telhado
              </span>
              {kpis.proximoDiaComChuva ? (
                <ShieldAlert size={16} className="text-amber-600 dark:text-amber-400" />
              ) : (
                <ShieldCheck size={16} className="text-emerald-600 dark:text-emerald-400" />
              )}
            </div>
            <div className="mt-2">
              <span className={`text-xs sm:text-sm font-black block ${
                kpis.proximoDiaComChuva ? 'text-amber-800 dark:text-amber-200' : 'text-emerald-800 dark:text-emerald-200'
              }`}>
                {kpis.proximoDiaComChuva ? 'Risco de Chuva Próxima' : 'Tempo Firme (Janela Segura)'}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 block mt-0.5">
                {kpis.proximoDiaComChuva 
                  ? `Chuva prevista em ${kpis.proximoDiaComChuva.diaSemana} (${kpis.proximoDiaComChuva.precipitacaoMm}mm)`
                  : 'Sem risco iminente de chuva para reparo'}
              </span>
            </div>
          </div>

          {/* Card 4: Localização Atual */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Unidade / Radar
              </span>
              <MapPin size={16} className="text-rose-500" />
            </div>
            <div className="mt-1.5">
              <span className="text-sm font-bold text-slate-800 dark:text-slate-200 block truncate" title={localizacaoAtual.nome}>
                {localizacaoAtual.cidade} - {localizacaoAtual.estado || 'SP'}
              </span>
              <button
                type="button"
                onClick={() => setIsEditingLocation(true)}
                className="text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer flex items-center gap-1 mt-0.5"
              >
                <span>Alterar Localização</span>
                <ChevronRight size={10} />
              </button>
            </div>
          </div>

        </div>

        {/* POP-UP / SELETOR DE LOCALIZAÇÃO */}
        {isEditingLocation && (
          <div className="mt-4 p-4 rounded-2xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 animate-fade-in">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold text-blue-900 dark:text-blue-200 flex items-center gap-1.5">
                <MapPin size={14} className="text-blue-600" />
                <span>Configurar Endereço / Cidade para a Previsão Meteorológica</span>
              </h4>
              <button
                type="button"
                onClick={() => setIsEditingLocation(false)}
                className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
              >
                Fechar
              </button>
            </div>

            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4 pointer-events-none" />
              <input
                type="text"
                value={searchCidadeQuery}
                onChange={(e) => handleSearchCidade(e.target.value)}
                placeholder="Digite o nome da cidade ou município (ex: Pirajuí, Marília, Bauru, Santos)..."
                autoFocus
                className="w-full pl-10 pr-4 py-2 bg-white dark:bg-slate-900 border border-blue-300 dark:border-blue-800 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            {/* Sugestões de Cidades */}
            {cidadesSugeridas.length > 0 && (
              <div className="mt-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg divide-y divide-slate-100 dark:divide-slate-800 max-h-48 overflow-y-auto">
                {cidadesSugeridas.map((cidade, idx) => (
                  <button
                    key={`${cidade.nome}-${idx}`}
                    type="button"
                    onClick={() => handleSelectCidade(cidade)}
                    className="w-full px-3.5 py-2 text-left text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer"
                  >
                    <span>{cidade.nome}</span>
                    <span className="text-[10px] text-slate-400">
                      Lat: {cidade.latitude.toFixed(2)}, Lon: {cidade.longitude.toFixed(2)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

      </div>

      {/* ========================================================================= */}
      {/* SUB-VISÃO 1: REGISTRO DE MEDIÇÕES DO PLUVIÔMETRO */}
      {/* ========================================================================= */}
      {subVisao === 'registros' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

          {/* Coluna Esquerda: Tabela de Registros do Pluviômetro (Item 6, 7 e 8) */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-3xl shadow-xl overflow-hidden flex flex-col">
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 dark:bg-slate-800/60">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center font-black">
                  <Droplets size={16} />
                </div>
                <div className="flex items-center gap-2.5">
                  <h3 className="text-sm sm:text-base font-black uppercase tracking-wider text-slate-900 dark:text-white">
                    REGISTROS
                  </h3>
                  <span className="text-slate-300 dark:text-slate-600 font-bold text-sm">|</span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-blue-500/10 dark:bg-blue-500/20 text-blue-700 dark:text-blue-300 text-xs font-black uppercase tracking-wider font-mono">
                    {registrosPluvFiltrados.length} {registrosPluvFiltrados.length === 1 ? 'APONTAMENTO' : 'APONTAMENTOS'}
                  </span>
                  {mesAnoFiltro && (
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 capitalize hidden sm:inline">
                      ({getMesAnoFormatado(mesAnoFiltro)})
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {mesAnoFiltro && registrosPluvFiltrados.length !== registrosPluv.length && (
                  <button
                    type="button"
                    onClick={() => setMesAnoFiltro('')}
                    className="px-2.5 py-1.5 text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Mostrar Todos ({registrosPluv.length})
                  </button>
                )}
              </div>
            </div>

            {registrosPluvFiltrados.length === 0 ? (
              <div className="p-12 text-center text-slate-400 space-y-3">
                <Droplets size={36} className="mx-auto text-slate-300 dark:text-slate-700" />
                <p className="text-sm font-medium">
                  Nenhum apontamento encontrado para {getMesAnoFormatado(mesAnoFiltro) || 'o período selecionado'}.
                </p>
                {mesAnoFiltro && (
                  <button
                    type="button"
                    onClick={() => setMesAnoFiltro('')}
                    className="text-xs text-blue-600 dark:text-blue-400 underline font-bold cursor-pointer"
                  >
                    Exibir todos os {registrosPluv.length} apontamentos gerais
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Visualização Desktop: Tabela Nativamente Estruturada em Modo Tabela (Excel Grid) */}
                <div className="hidden md:block border border-slate-300 dark:border-slate-700 rounded-none overflow-hidden bg-slate-200 dark:bg-slate-800 shadow-xs">
                  <div 
                    className="overflow-x-auto max-h-[320px] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.5)_transparent] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-slate-100 dark:[&::-webkit-scrollbar-track]:bg-slate-800/80 [&::-webkit-scrollbar-thumb]:bg-slate-400/50 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400/80 [&::-webkit-scrollbar-thumb]:rounded-none"
                    style={{ overscrollBehavior: 'contain' }}
                  >
                    <table className="min-w-[460px] w-full border-separate border-spacing-0 text-left text-xs bg-white dark:bg-slate-900">
                      <thead className="sticky top-0 z-30 select-none text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 bg-slate-200 dark:bg-slate-800">
                        <tr>
                          <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 px-3 py-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[120px]">Data</th>
                          <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 px-3 py-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[100px]">Hora</th>
                          <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 px-3 py-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600">Volume Medido</th>
                          <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 px-3 py-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[100px]">Ações</th>
                        </tr>
                      </thead>
                      <tbody>
                        {registrosPluvPaginados.map((reg) => (
                          <tr 
                            key={reg.id} 
                            className="text-xs odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-900 dark:even:bg-slate-850/50 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition-colors"
                          >
                            <td className="px-3 py-2 font-bold text-slate-900 dark:text-white whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700/80 text-center font-mono">
                              {reg.data.split('-').reverse().join('/')}
                            </td>
                            <td className="px-3 py-2 font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700/80 text-center font-mono">
                              {reg.hora || '—'}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700/80 text-center">
                              <span className="font-mono font-black text-xs sm:text-sm text-blue-600 dark:text-blue-400">
                                {reg.volumeMm} mm
                              </span>
                            </td>
                            <td className="px-3 py-2 text-center whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700/80">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSenhaModalConfig({
                                      isOpen: true,
                                      acaoNome: 'Editar Medição Pluviométrica',
                                      descricao: `Informe a senha de autorização para alterar o registro de ${reg.volumeMm}mm do dia ${reg.data.split('-').reverse().join('/')}.`,
                                      onSuccess: () => {
                                        setEditingRecord(reg);
                                        setIsModalOpen(true);
                                      }
                                    });
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-blue-500 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                                  title="Editar medição (Requer Senha)"
                                >
                                  <Edit3 size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSenhaModalConfig({
                                      isOpen: true,
                                      acaoNome: 'Excluir Medição Pluviométrica',
                                      descricao: `Informe a senha de autorização para excluir a medição de ${reg.volumeMm}mm do dia ${reg.data.split('-').reverse().join('/')}.`,
                                      onSuccess: async () => {
                                        await onDeletePluv(reg.id);
                                        notify.success(`Medição de ${reg.volumeMm}mm excluída com sucesso.`);
                                      }
                                    });
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950 transition cursor-pointer"
                                  title="Excluir medição (Requer Senha)"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Visualização Mobile: Cards Compactos com Scroll Interno (~6 visíveis) */}
                <div 
                  className="block md:hidden divide-y divide-slate-200 dark:divide-slate-800 max-h-[295px] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.3)_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-400/30 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400/60 [&::-webkit-scrollbar-thumb]:rounded-full"
                  style={{ overscrollBehavior: 'contain' }}
                >
                  {registrosPluvPaginados.map((reg) => (
                    <div key={reg.id} className="p-3 space-y-2 bg-white dark:bg-slate-900">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white text-xs">
                          <Calendar size={13} className="text-blue-500" />
                          <span>{reg.data.split('-').reverse().join('/')} {reg.hora ? `— ${reg.hora}` : ''}</span>
                        </div>
                        <span className="font-mono font-black text-sm text-blue-600 dark:text-blue-400">
                          {reg.volumeMm} mm
                        </span>
                      </div>

                      {/* Ações Mobile com Senha */}
                      <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={() => {
                            setSenhaModalConfig({
                              isOpen: true,
                              acaoNome: 'Editar Medição Pluviométrica',
                              descricao: `Informe a senha de autorização para alterar o registro de ${reg.volumeMm}mm do dia ${reg.data.split('-').reverse().join('/')}.`,
                              onSuccess: () => {
                                setEditingRecord(reg);
                                setIsModalOpen(true);
                              }
                            });
                          }}
                          className="px-2 py-1 text-slate-600 dark:text-slate-300 hover:text-blue-600 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                        >
                          <Edit3 size={12} />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSenhaModalConfig({
                              isOpen: true,
                              acaoNome: 'Excluir Medição Pluviométrica',
                              descricao: `Informe a senha de autorização para excluir a medição de ${reg.volumeMm}mm do dia ${reg.data.split('-').reverse().join('/')}.`,
                              onSuccess: async () => {
                                await onDeletePluv(reg.id);
                                notify.success(`Medição de ${reg.volumeMm}mm excluída com sucesso.`);
                              }
                            });
                          }}
                          className="px-2 py-1 text-rose-600 dark:text-rose-400 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                        >
                          <Trash2 size={12} />
                          <span>Excluir</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Rodapé e Paginação da Pluviometria (Até 12 registros por página) */}
                <div className="p-3 bg-slate-50/80 dark:bg-slate-800/60 border-t border-slate-300 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <div className="font-medium text-[11px]">
                    Mostrando <strong className="text-slate-800 dark:text-slate-200">{((currentPagePluv - 1) * itemsPerPagePluv) + 1}–{Math.min(currentPagePluv * itemsPerPagePluv, registrosPluvFiltrados.length)}</strong> de{' '}
                    <strong className="text-slate-800 dark:text-slate-200">{registrosPluvFiltrados.length}</strong> registros
                  </div>

                  {totalPagesPluv > 1 && (
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] mr-1">
                        Página <strong className="text-slate-800 dark:text-slate-200">{currentPagePluv}</strong> de{' '}
                        <strong className="text-slate-800 dark:text-slate-200">{totalPagesPluv}</strong>
                      </span>
                      <button
                        type="button"
                        disabled={currentPagePluv <= 1}
                        onClick={() => setCurrentPagePluv(p => Math.max(1, p - 1))}
                        className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all"
                        aria-label="Página anterior"
                      >
                        <ChevronLeft size={15} />
                      </button>
                      <button
                        type="button"
                        disabled={currentPagePluv >= totalPagesPluv}
                        onClick={() => setCurrentPagePluv(p => Math.min(totalPagesPluv, p + 1))}
                        className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all"
                        aria-label="Próxima página"
                      >
                        <ChevronRight size={15} />
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Coluna Direita: Gráfico de Volume Diário de Chuva (Recharts) */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-3xl p-5 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <BarChart3 size={18} className="text-blue-500" />
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Precipitação Diária (mm de chuva por dia)
                  </h4>
                </div>
                <span className="text-xs text-slate-400">
                  {mesAnoFiltro ? `${getMesAnoFormatado(mesAnoFiltro)}` : `Últimos ${chartDataHistorico.length} registros`}
                </span>
              </div>

              {chartDataHistorico.length > 0 ? (
                <div className="h-[295px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartDataHistorico} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                      <XAxis dataKey="dataFmt" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip 
                        formatter={(val: any) => [`${val} mm`, 'Chuva']}
                        labelFormatter={(label) => `Data: ${label}`}
                        contentStyle={{ borderRadius: '12px', fontSize: '12px' }}
                      />
                      <Bar dataKey="volume" fill="#0284c7" radius={[6, 6, 0, 0]} name="Chuva (mm)" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[295px] w-full flex flex-col items-center justify-center text-slate-400 space-y-2 border border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                  <BarChart3 size={32} className="opacity-40 text-blue-500" />
                  <p className="text-xs font-semibold">Sem dados de precipitação para exibir no gráfico</p>
                </div>
              )}
            </div>
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VISÃO 2: PREVISÃO DO TEMPO & CALENDÁRIO MENSAL DO TELHADO */}
      {/* ========================================================================= */}
      {subVisao === 'previsao' && (
        <div className="space-y-6">
          
          {/* Topo da Previsão: Título Objetivo e Seletores (Itens 3, 4, 5, 6, 7, 8) */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 rounded-3xl shadow-sm">
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white uppercase tracking-tight">
                {modoPrevisao === '7dias' 
                  ? 'PREVISÃO METEOROLÓGICA — 7 DIAS' 
                  : `GRADE COMPLETA — ${(previsao?.mesAno || getMesAnoFormatado(mesAnoFiltro) || 'MÊS ATUAL').toUpperCase()}`}
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
              
              {/* Seletor METEO BLUE / WIND (Item 5) */}
              <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-inner">
                <button
                  type="button"
                  onClick={() => handleTrocarProvedor('meteoblue')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
                    provedorClima === 'meteoblue'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  title="Fonte de previsão: Meteo Blue"
                >
                  <span className="w-2 h-2 rounded-full bg-cyan-400" />
                  <span>METEO BLUE</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleTrocarProvedor('windy')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 cursor-pointer ${
                    provedorClima === 'windy'
                      ? 'bg-orange-600 text-white shadow-md'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  title="Fonte de previsão: Wind"
                >
                  <Wind size={13} />
                  <span>WIND</span>
                </button>
              </div>

              {/* Botão RADAR ao lado de WIND (Item 6) */}
              <button
                type="button"
                onClick={() => setIsRadarModalOpen(true)}
                className={`px-3.5 py-1.5 rounded-xl border text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-xs ${
                  provedorClima === 'windy'
                    ? 'bg-orange-500 hover:bg-orange-600 text-white border-orange-500 shadow-sm'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
                title="Abrir mapa de radar meteorológico da região"
              >
                <span>🛰️</span>
                <span>RADAR</span>
              </button>

              {/* Seletor 7 DIAS / MÊS COMPLETO (Item 7) */}
              <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setModoPrevisao('7dias')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    modoPrevisao === '7dias'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Calendar size={13} />
                  <span>7 DIAS</span>
                </button>

                <button
                  type="button"
                  onClick={() => setModoPrevisao('calendario')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer ${
                    modoPrevisao === 'calendario'
                      ? 'bg-blue-600 text-white shadow-md'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Layers size={13} />
                  <span>MÊS COMPLETO</span>
                </button>
              </div>

            </div>
          </div>

          {/* BANNER DE ALERTA COM BOTÃO DISPARAR NO WHATSAPP (Item 8) */}
          <div className={`p-4 sm:p-5 rounded-3xl border shadow-lg transition-all animate-in fade-in slide-in-from-top-2 duration-300 ${
            alertaMeteorologico?.alertaGeralAtivo?.nivel === 'ALERTA_MAXIMO'
              ? 'bg-gradient-to-r from-rose-500/15 via-red-500/10 to-rose-500/5 border-rose-400 dark:border-rose-800 text-rose-950 dark:text-rose-100'
              : alertaMeteorologico?.alertaGeralAtivo?.nivel === 'ALERTA_PREVENTIVO'
                ? 'bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/5 border-amber-400 dark:border-amber-800 text-amber-950 dark:text-amber-100'
                : 'bg-gradient-to-r from-blue-500/15 via-cyan-500/10 to-blue-500/5 border-blue-200 dark:border-blue-800 text-blue-950 dark:text-blue-100'
          }`}>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className={`p-3 rounded-2xl shrink-0 shadow-sm ${
                  alertaMeteorologico?.alertaGeralAtivo?.nivel === 'ALERTA_MAXIMO'
                    ? 'bg-rose-600 text-white animate-pulse'
                    : alertaMeteorologico?.alertaGeralAtivo?.nivel === 'ALERTA_PREVENTIVO'
                      ? 'bg-amber-600 text-white'
                      : 'bg-blue-600 text-white'
                }`}>
                  <BellRing size={22} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-black/10 dark:bg-white/10 tracking-wide">
                      {alertaMeteorologico?.alertaGeralAtivo?.periodoRotulo || 'DEFESA CIVIL DO ARMAZÉM'}
                    </span>
                    <h4 className="text-sm sm:text-base font-black tracking-tight">
                      {alertaMeteorologico?.alertaGeralAtivo?.titulo || 'Monitoramento Preventivo Meteorológico'}
                    </h4>
                  </div>
                  <p className="text-xs mt-1 opacity-90 leading-relaxed font-medium">
                    {alertaMeteorologico?.alertaGeralAtivo ? (
                      <>
                        Previsão de <strong>{alertaMeteorologico.alertaGeralAtivo.volumeTotalMm} mm</strong> de chuva ({alertaMeteorologico.alertaGeralAtivo.probabilidadeMaxima}% prob.) em {localizacaoAtual.cidade} - {localizacaoAtual.estado}. {alertaMeteorologico.alertaGeralAtivo.motivosRisco.join(' • ')}
                      </>
                    ) : (
                      <>
                        Condições meteorológicas monitoradas via <strong>{provedorClima === 'windy' ? 'Wind' : 'Meteo Blue'}</strong> para {localizacaoAtual.cidade} - {localizacaoAtual.estado}. Dispare o boletim de tempo firme ou alertas para o grupo operacional.
                      </>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end md:self-auto shrink-0">
                <button
                  type="button"
                  onClick={() => setIsAlertasModalOpen(true)}
                  className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition flex items-center gap-2 cursor-pointer shadow-md hover:shadow-lg"
                >
                  <Send size={15} />
                  <span>DISPARAR NO WHATSAPP</span>
                </button>
              </div>
            </div>
          </div>

          {isLoadingPrevisao ? (
            <div className="p-12 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800">
              <RefreshCw size={28} className="animate-spin mx-auto mb-2 text-blue-500" />
              <p className="text-xs font-medium">Consultando radar meteorológico da unidade...</p>
            </div>
          ) : !previsao?.dias || previsao.dias.length === 0 ? (
            <div className="p-10 text-center text-slate-400 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800">
              <AlertTriangle size={32} className="mx-auto mb-2 text-amber-500" />
              <p className="text-sm font-bold">Não foi possível carregar a previsão no momento.</p>
              <p className="text-xs mt-1">Verifique sua conexão ou tente atualizar novamente.</p>
            </div>
          ) : modoPrevisao === '7dias' ? (
            /* ================= MODO 1: 7 DIAS EM CARDS DETALHADOS ================= */
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
              {previsao.dias.map((dia, idx) => {
                const isToday = idx === 0;
                const isRisco = dia.janelaManutencao === 'RISCO_CHUVA';
                const isAtencao = dia.janelaManutencao === 'ATENCAO';

                return (
                  <div
                    key={dia.data}
                    onClick={() => setSelectedDiaCalendario(dia)}
                    className={`p-4 rounded-2xl border flex flex-col justify-between transition-all cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 hover:shadow-md hover:scale-[1.02] ${
                      isRisco
                        ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/60 shadow-sm'
                        : isAtencao
                        ? 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900/60'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm'
                    }`}
                    title="Clique para ver detalhamento operacional completo em pop-up"
                  >
                    <div>
                      {/* Topo do Card: Dia da Semana e Data */}
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
                        <span className="text-xs font-black text-slate-900 dark:text-white uppercase">
                          {isToday ? 'Hoje' : dia.diaSemana}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {dia.data && dia.data.includes('-') ? dia.data.split('-').slice(1).reverse().join('/') : (dia.data || '')}
                        </span>
                      </div>

                      {/* Ícone e Condição */}
                      <div className="py-4 text-center">
                        <div className="flex justify-center mb-2">
                          {renderWeatherIcon(dia.iconeClima, 32)}
                        </div>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block truncate" title={dia.descricaoClima}>
                          {dia.descricaoClima}
                        </span>
                        <div className="flex items-center justify-center gap-2 mt-1 text-xs font-medium text-slate-500">
                          <span className="font-bold text-slate-900 dark:text-white">{dia.temperaturaMax}°</span>
                          <span>/</span>
                          <span>{dia.temperaturaMin}°</span>
                        </div>
                      </div>

                      {/* Indicadores de Chuva */}
                      <div className="bg-slate-100/70 dark:bg-slate-800/60 p-2.5 rounded-xl space-y-1 text-center">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-500">Precipitação:</span>
                          <span className="font-mono font-black text-blue-600 dark:text-blue-400">
                            {dia.precipitacaoMm} mm
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-500">Probabilidade:</span>
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            {dia.probabilidadeChuvaPercent}%
                          </span>
                        </div>
                        {dia.janelaHorariaChuva && dia.janelaHorariaChuva !== 'Sem chuva prevista' && (
                          <div className="pt-1 mt-1 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[10px]">
                            <span className="text-blue-600 dark:text-blue-400 font-bold flex items-center gap-1">
                              <Clock size={10} /> Janela:
                            </span>
                            <span className="font-bold text-slate-800 dark:text-slate-200 font-mono text-[9px]">
                              {dia.janelaHorariaChuva}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Badge de Janela de Manutenção Operacional */}
                    <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md inline-block ${
                        isRisco
                          ? 'bg-rose-600 text-white'
                          : isAtencao
                          ? 'bg-amber-600 text-white'
                          : 'bg-emerald-600 text-white'
                      }`}>
                        {isRisco ? 'Risco Chuva' : isAtencao ? 'Atenção' : 'Janela Ideal'}
                      </span>
                    </div>

                  </div>
                );
              })}
            </div>
          ) : (
            /* ================= MODO 2: CALENDÁRIO DO MÊS INTEIRO ================= */
            <div className="space-y-4">
              
              {/* 3 Cards Independentes com Destaque Visual (Item 9) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                
                {/* CARD 1 — JANELA SEGURA */}
                <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between hover:border-emerald-400 dark:hover:border-emerald-600 transition-colors">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      CARD 1 — JANELA SEGURA
                    </span>
                    <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50" />
                  </div>
                  <div className="mt-3">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl sm:text-3xl font-black font-mono text-emerald-600 dark:text-emerald-400">
                        {resumoMensal.diasSeguros}
                      </span>
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">dias</span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-1 block">
                      Tempo firme ideal para trabalho em altura (NR-35)
                    </span>
                  </div>
                </div>

                {/* CARD 2 — DIAS DE PRECIPITAÇÃO */}
                <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between hover:border-blue-400 dark:hover:border-blue-600 transition-colors">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      CARD 2 — DIAS DE PRECIPITAÇÃO
                    </span>
                    <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shadow-sm shadow-blue-500/50" />
                  </div>
                  <div className="mt-3">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl sm:text-3xl font-black font-mono text-blue-600 dark:text-blue-400">
                        {resumoMensal.diasAtencao}
                      </span>
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">dias</span>
                      <span className="text-xs text-slate-400 ml-1">({resumoMensal.totalChuvaMm} mm)</span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-1 block">
                      Dias com chuva acumulada ou atenção moderada
                    </span>
                  </div>
                </div>

                {/* CARD 3 — RISCO DE CHUVA */}
                <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col justify-between hover:border-rose-400 dark:hover:border-rose-600 transition-colors">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      CARD 3 — RISCO DE CHUVA
                    </span>
                    <div className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-sm shadow-rose-500/50 animate-pulse" />
                  </div>
                  <div className="mt-3">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-2xl sm:text-3xl font-black font-mono text-rose-600 dark:text-rose-400">
                        {resumoMensal.diasRisco}
                      </span>
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">dias</span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 mt-1 block">
                      Precipitação intensa com risco operacional
                    </span>
                  </div>
                </div>

              </div>

              {/* Grade do Calendário Mensal */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-3 sm:p-5 shadow-sm">
                
                {/* Cabeçalho dos Dias da Semana */}
                <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-black uppercase text-slate-500 dark:text-slate-400 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <span>Domingo</span>
                  <span>Segunda</span>
                  <span>Terça</span>
                  <span>Quarta</span>
                  <span>Quinta</span>
                  <span>Sexta</span>
                  <span>Sábado</span>
                </div>

                {/* Dias do Mês */}
                <div className="grid grid-cols-7 gap-2 sm:gap-3 mt-3">
                  {/* Padding de dias antes do dia 1º */}
                  {Array.from({ length: calendarioMensalData.paddingStart }).map((_, i) => (
                    <div 
                      key={`pad-${i}`} 
                      className="min-h-[110px] rounded-2xl bg-slate-50/50 dark:bg-slate-850/20 border border-dashed border-slate-200/60 dark:border-slate-800/40 opacity-30 pointer-events-none" 
                    />
                  ))}

                  {/* Células de cada dia do mês */}
                  {calendarioMensalData.dias.map((dia) => {
                    const hojeIso = new Date().toISOString().split('T')[0];
                    const isToday = dia.data === hojeIso;
                    const isSelected = selectedDiaCalendario?.data === dia.data;
                    const isRisco = dia.janelaManutencao === 'RISCO_CHUVA';
                    const isAtencao = dia.janelaManutencao === 'ATENCAO';
                    
                    const medicaoReal = registrosPluv.find(r => r.data === dia.data);
                    const goteirasNoDia = recordsGoteiras.filter(g => g.dataVerificacao === dia.data || g.dataSolicitacao === dia.data);
                    const diaNum = dia.data && dia.data.includes('-') ? dia.data.split('-')[2] : (dia.data || dia.diaSemana || '');

                    return (
                      <div
                        key={dia.data}
                        onClick={() => setSelectedDiaCalendario(dia)}
                        className={`min-h-[115px] sm:min-h-[125px] p-2 sm:p-2.5 rounded-2xl border flex flex-col justify-between transition-all cursor-pointer relative ${
                          isSelected
                            ? 'ring-2 ring-blue-500 bg-blue-50/80 dark:bg-blue-950/50 border-blue-400 shadow-md scale-[1.01]'
                            : isToday
                            ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/20 shadow-xs ring-1 ring-blue-500/40'
                            : isRisco
                            ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-900/40 hover:border-rose-300'
                            : isAtencao
                            ? 'bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/40 hover:border-amber-300'
                            : 'bg-white dark:bg-slate-850/40 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {/* Topo: Número do dia e badge Hoje */}
                        <div className="flex items-center justify-between">
                          <span className={`text-xs sm:text-sm font-black ${isToday ? 'text-blue-600 dark:text-blue-400 font-extrabold' : 'text-slate-800 dark:text-slate-200'}`}>
                            {diaNum}
                          </span>
                          {isToday && (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-blue-600 text-white shadow-xs">
                              Hoje
                            </span>
                          )}
                        </div>

                        {/* Ícone e Temperaturas */}
                        <div className="my-1 flex items-center justify-between">
                          <div className="scale-80 sm:scale-90 origin-left">
                            {renderWeatherIcon(dia.iconeClima, 22)}
                          </div>
                          <div className="text-right text-[10px] sm:text-[11px] font-bold text-slate-700 dark:text-slate-300">
                            <span>{dia.temperaturaMax}°</span>
                            <span className="text-slate-400 text-[9px] ml-0.5 font-normal">/{dia.temperaturaMin}°</span>
                          </div>
                        </div>

                        {/* Chuva e Badges */}
                        <div className="space-y-1 text-[9px] sm:text-[10px]">
                          <div className="flex items-center justify-between font-mono">
                            <span className="text-slate-400">Chuva:</span>
                            <span className={`font-bold ${dia.precipitacaoMm > 0 ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`}>
                              {dia.precipitacaoMm} mm
                            </span>
                          </div>

                          {/* Medição Real Pluviômetro */}
                          {medicaoReal && (
                            <div className="bg-blue-100 dark:bg-blue-900/60 text-blue-800 dark:text-blue-200 px-1 py-0.5 rounded text-[8px] sm:text-[9px] font-black truncate" title={`Medição real no armazém: ${medicaoReal.volumeMm} mm`}>
                              💧 {medicaoReal.volumeMm} mm real
                            </div>
                          )}

                          {/* Goteiras reportadas */}
                          {goteirasNoDia.length > 0 && (
                            <div className="bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 px-1 py-0.5 rounded text-[8px] sm:text-[9px] font-black truncate">
                              ⚠️ {goteirasNoDia.length} goteira{goteirasNoDia.length > 1 ? 's' : ''}
                            </div>
                          )}

                          {/* Status Operacional */}
                          <div className={`text-center py-0.5 rounded text-[8px] font-black uppercase tracking-wider ${
                            isRisco ? 'bg-rose-600 text-white' : isAtencao ? 'bg-amber-600 text-white' : 'bg-emerald-600 text-white'
                          }`}>
                            {isRisco ? 'Risco Chuva' : isAtencao ? 'Atenção' : 'Janela Ideal'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Janela de Manutenção no Telhado (Item 10) */}
          <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="px-2.5 py-1 rounded-xl bg-blue-600 text-white text-xs font-black tracking-wider uppercase shadow-xs">
                  E — JANELAS
                </span>
                <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-tight">
                  Janela de Manutenção no Telhado
                </h4>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-black uppercase">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>JANELA VERDE — IDEAL</span>
              </div>
            </div>

            {/* Legenda Dinâmica e Intuitiva */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/40">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                  <span className="text-xs font-black text-emerald-800 dark:text-emerald-300 uppercase">
                    Verde — Ideal
                  </span>
                </div>
                <p className="text-[11px] text-emerald-900/80 dark:text-emerald-200/80 mt-1 font-medium leading-snug">
                  Tempo firme (0 mm). Seguro para trabalho em altura e reparos de terças/telhas (NR-35).
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/40">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
                  <span className="text-xs font-black text-amber-800 dark:text-amber-300 uppercase">
                    Amarelo — Atenção
                  </span>
                </div>
                <p className="text-[11px] text-amber-900/80 dark:text-amber-200/80 mt-1 font-medium leading-snug">
                  Instabilidade ou garoa fraca. Monitorar o radar antes de autorizar subida no telhado.
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-800/40">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0" />
                  <span className="text-xs font-black text-rose-800 dark:text-rose-300 uppercase">
                    Vermelho — Risco de Chuva
                  </span>
                </div>
                <p className="text-[11px] text-rose-900/80 dark:text-rose-200/80 mt-1 font-medium leading-snug">
                  Precipitação (&gt; 5 mm). Trabalho em altura suspenso. Instalar lonas preventivas.
                </p>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VISÃO 3: CRUZAMENTO ANALÍTICO CHUVA X GOTEIRAS */}
      {/* ========================================================================= */}
      {subVisao === 'cruzamento' && (
        <div className="space-y-6">
          
          {/* Título do Bloco (Item 11 e Item 12) */}
          <div>
            <h3 className="text-base sm:text-lg font-black uppercase text-slate-900 dark:text-white tracking-tight">
              Cruzamento Analítico — Volume de Chuva versus Ocorrência de Goteira
            </h3>
          </div>

          {/* Gráfico Combinado: Chuva (mm) vs Goteiras Reportadas */}
          {dadosCruzamento.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 shadow-xl">
              
              {/* Identificação interna do Card (Item 12) */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <TrendingUp size={18} className="text-blue-500" />
                  <h4 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                    CORRELAÇÃO TEMPORAL — PRECIPITAÇÃO × GOTEIRA
                  </h4>
                </div>
                <span className="text-xs text-slate-400 font-semibold">Histórico de eventos</span>
              </div>

              {/* Indicadores Chuva / Goteira / Reparos (Item 13) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-5">
                <div className="p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/40">
                  <span className="text-[11px] font-black uppercase tracking-wider text-blue-700 dark:text-blue-300 block">
                    CHUVA (MM)
                  </span>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-2xl sm:text-3xl font-black font-mono text-blue-700 dark:text-blue-300">
                      {kpisCruzamento.totalChuvaMm}
                    </span>
                    <span className="text-xs font-bold text-blue-600 dark:text-blue-400">mm</span>
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 block">
                    Volume acumulado nos eventos analisados
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40">
                  <span className="text-[11px] font-black uppercase tracking-wider text-rose-700 dark:text-rose-300 block">
                    GOTEIRAS NOTADAS
                  </span>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-2xl sm:text-3xl font-black font-mono text-rose-700 dark:text-rose-300">
                      {kpisCruzamento.totalGoteiras}
                    </span>
                    <span className="text-xs font-bold text-rose-600 dark:text-rose-400">ocorrências</span>
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 block">
                    Incidências registradas durante os episódios
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40">
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300 block">
                    REPAROS CONCLUÍDOS
                  </span>
                  <div className="mt-2 flex items-baseline gap-1.5">
                    <span className="text-2xl sm:text-3xl font-black font-mono text-emerald-700 dark:text-emerald-300">
                      {kpisCruzamento.totalReparadas}
                    </span>
                    <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">concluídos</span>
                  </div>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 block">
                    Manutenções realizadas no período
                  </span>
                </div>
              </div>

              {/* Gráfico */}
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={dadosCruzamento.slice().reverse()} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                    <XAxis dataKey="dataFmt" tick={{ fontSize: 11 }} />
                    <YAxis yAxisId="left" tick={{ fontSize: 11 }} label={{ value: 'Chuva (mm)', angle: -90, position: 'insideLeft', fontSize: 10 }} />
                    <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11 }} label={{ value: 'Goteiras', angle: 90, position: 'insideRight', fontSize: 10 }} />
                    <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '12px' }} />
                    <Legend />
                    <Bar yAxisId="left" dataKey="chuvaMm" fill="#0284c7" name="Chuva (mm)" radius={[4, 4, 0, 0]} />
                    <Line yAxisId="right" type="monotone" dataKey="goteirasReportadas" stroke="#e11d48" strokeWidth={2.5} name="Goteiras Notadas" />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* 4 INDICADORES ANALÍTICOS DE CRUZAMENTO CHUVA × GOTEIRAS (Item 10) */}
          {/* ========================================================================= */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <span className="text-[10px] font-black tracking-wider uppercase text-indigo-600 dark:text-indigo-400">
                  Diagnóstico Estrutural & Correlação
                </span>
                <h4 className="text-sm sm:text-base font-black uppercase text-slate-900 dark:text-white">
                  Indicadores de Reincidência e Resposta às Chuvas
                </h4>
              </div>
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Base real: {recordsGoteiras.length} goteiras e {registrosPluv.length} medições
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Indicador 1: Locais com Maior Reincidência */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400">
                      Reincidência por Posição
                    </span>
                    <AlertTriangle size={15} className="text-rose-500" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Locais com maior volume de chamados registrados
                  </p>
                </div>

                <div className="mt-3 space-y-1.5">
                  {analiseCruzamentoAvancada.locaisReincidentes.length > 0 ? (
                    analiseCruzamentoAvancada.locaisReincidentes.slice(0, 3).map((loc, i) => (
                      <div key={loc.posicao} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-700/50 last:border-0">
                        <span className="font-bold text-slate-800 dark:text-slate-200 truncate pr-2 max-w-[170px]" title={loc.posicao}>
                          {i + 1}. {loc.posicao}
                        </span>
                        <span className="font-mono font-black text-rose-600 dark:text-rose-400 text-[11px] px-1.5 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/40">
                          {loc.total}x
                        </span>
                      </div>
                    ))
                  ) : (
                    <span className="text-xs text-slate-400 italic">Nenhuma reincidência catalogada</span>
                  )}
                </div>
              </div>

              {/* Indicador 2: Ocorrências em Períodos de Chuva */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      Chuva vs Chamados
                    </span>
                    <CloudRain size={15} className="text-blue-500" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Relação temporal com dias de precipitação
                  </p>
                </div>

                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Em dias com chuva:</span>
                    <span className="text-sm font-black font-mono text-blue-600 dark:text-blue-400">
                      {analiseCruzamentoAvancada.goteirasEmDiasChuva}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Em dias secos / inspeção:</span>
                    <span className="text-sm font-black font-mono text-slate-700 dark:text-slate-300">
                      {analiseCruzamentoAvancada.goteirasEmDiasSecos}
                    </span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                    <div 
                      className="bg-blue-600 h-full"
                      style={{ 
                        width: `${recordsGoteiras.length > 0 ? (analiseCruzamentoAvancada.goteirasEmDiasChuva / recordsGoteiras.length) * 100 : 0}%` 
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Indicador 3: Evolução Após Intervenções */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      Eficácia de Reparos
                    </span>
                    <ShieldCheck size={15} className="text-emerald-500" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Comportamento pós-manutenção concluída
                  </p>
                </div>

                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Resolvidas sem reincidência:</span>
                    <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                      {analiseCruzamentoAvancada.posicoesResolvidasDefinitivas}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Com novos registros pós-obra:</span>
                    <span className="text-sm font-black font-mono text-amber-600 dark:text-amber-400">
                      {analiseCruzamentoAvancada.posicoesComReincidenciaPosManut}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 block">
                    Monitoramento contínuo da integridade das telhas
                  </span>
                </div>
              </div>

              {/* Indicador 4: Locais que Exigem Acompanhamento */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
                      Acompanhamento Ativo
                    </span>
                    <Clock size={15} className="text-amber-500" />
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Posições pendentes ou em tratamento
                  </p>
                </div>

                <div className="mt-3 space-y-1.5">
                  {analiseCruzamentoAvancada.locaisAcompanhamento.length > 0 ? (
                    analiseCruzamentoAvancada.locaisAcompanhamento.slice(0, 3).map((loc, i) => (
                      <div key={loc.posicao} className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-700/50 last:border-0">
                        <span className="font-bold text-slate-800 dark:text-slate-200 truncate pr-2 max-w-[170px]" title={loc.posicao}>
                          {loc.posicao}
                        </span>
                        <span className="font-mono font-black text-amber-600 dark:text-amber-400 text-[11px] px-1.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40">
                          {loc.pendentes} pend.
                        </span>
                      </div>
                    ))
                  ) : (
                    <span className="text-xs text-emerald-600 font-bold">Nenhuma pendência ativa no momento</span>
                  )}
                </div>
              </div>
            </div>

            {/* Alerta metodológico de Correlação vs Causa (Item 10) */}
            <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/50 flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300">
              <Info size={16} className="text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <strong className="text-blue-900 dark:text-blue-200">Nota Técnica de Correlação:</strong> A associação entre precipitação pluviométrica e ocorrências de goteiras expressa correlação temporal verificada em campo. Não constitui comprovação automática de causa isolada, visto que desgastes térmicos, fixações de telhas, transbordamento de calhas e intervenções civis exercem influência sobre o comportamento da cobertura.
              </div>
            </div>
          </div>

          {/* Matriz de Impacto por Evento Climático (Item 3: Tabela Retangular sem cantos arredondados) */}
          <div className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-none shadow-xs overflow-hidden">
            
            {/* Título Centralizado da Matriz (Item 3) */}
            <div className="p-3.5 sm:p-4 border-b border-slate-300 dark:border-slate-700 bg-slate-200 dark:bg-slate-800 text-center">
              <h4 className="text-xs sm:text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                MATRIZ DE IMPACTO POR EVENTO CLIMÁTICO
              </h4>
            </div>

            {/* Filtro por Data (Item 17) */}
            <div className="p-3 sm:p-4 bg-slate-100/70 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
                Exibindo <span className="text-slate-900 dark:text-white font-extrabold">{dadosCruzamentoFiltrados.length}</span> {dadosCruzamentoFiltrados.length === 1 ? 'registro' : 'registros'}
                {filtroDataMatriz && <span className="text-blue-600 dark:text-blue-400 ml-1">filtrados por "{filtroDataMatriz}"</span>}
              </div>

              <div className="flex items-center gap-2">
                <div className="relative flex items-center">
                  <Search size={14} className="absolute left-3 text-slate-400 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Digitar data (ex: 15/08 ou 2026-08)..."
                    value={filtroDataMatriz}
                    onChange={(e) => setFiltroDataMatriz(e.target.value)}
                    className="pl-8 pr-7 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none w-52 sm:w-60 font-medium text-slate-900 dark:text-white shadow-xs"
                  />
                  {filtroDataMatriz && (
                    <button
                      type="button"
                      onClick={() => setFiltroDataMatriz('')}
                      className="absolute right-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs font-bold"
                      title="Limpar filtro"
                    >
                      ×
                    </button>
                  )}
                </div>

                <div className="relative">
                  <label className="cursor-pointer px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-1.5 text-xs font-bold shadow-xs">
                    <Calendar size={14} className="text-blue-500" />
                    <span className="hidden sm:inline">Calendário</span>
                    <input
                      type="date"
                      onChange={(e) => {
                        if (e.target.value) {
                          const [y, m, d] = e.target.value.split('-');
                          setFiltroDataMatriz(`${d}/${m}/${y}`);
                        }
                      }}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                      title="Selecionar data no calendário"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Tabela Formatada Padrão LOG (Item 15) com Scroll Interno para ~10 Registros (Item 16) */}
            {dadosCruzamentoFiltrados.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs space-y-1">
                <p className="font-semibold">Nenhum evento climático encontrado para o filtro aplicado.</p>
                {filtroDataMatriz && (
                  <button
                    type="button"
                    onClick={() => setFiltroDataMatriz('')}
                    className="text-blue-600 dark:text-blue-400 underline font-bold mt-1 inline-block"
                  >
                    Limpar filtro de data
                  </button>
                )}
              </div>
            ) : (
              <div className="border border-slate-300 dark:border-slate-700 rounded-none overflow-hidden bg-slate-200 dark:bg-slate-800 shadow-xs">
                <div 
                  className="overflow-x-auto max-h-[460px] overflow-y-auto [scrollbar-width:thin] [scrollbar-color:rgba(148,163,184,0.5)_transparent] [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-slate-100 dark:[&::-webkit-scrollbar-track]:bg-slate-800/80 [&::-webkit-scrollbar-thumb]:bg-slate-400/50 hover:[&::-webkit-scrollbar-thumb]:bg-slate-400/80 [&::-webkit-scrollbar-thumb]:rounded-none"
                  style={{ overscrollBehavior: 'contain' }}
                >
                  <table className="min-w-[850px] w-full border-separate border-spacing-0 text-left text-xs bg-white dark:bg-slate-900">
                    <thead className="sticky top-0 z-30 select-none text-[11px] font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 bg-slate-200 dark:bg-slate-800">
                      <tr>
                        <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 px-4 py-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[130px]">Data do Evento</th>
                        <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 px-4 py-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[160px]">Chuva no Pluviômetro</th>
                        <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 px-4 py-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[120px]">Intensidade</th>
                        <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 px-4 py-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[140px]">Goteiras Notadas</th>
                        <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 px-4 py-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600 w-[140px]">Reparos Concluídos</th>
                        <th className="sticky top-0 z-30 bg-slate-200 dark:bg-slate-800 px-4 py-2.5 text-center border-b-2 border-r border-slate-300 dark:border-slate-600">Impacto no Armazém</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dadosCruzamentoFiltrados.map((item, idx) => {
                        const impactoBadge: Record<string, { label: string; bg: string }> = {
                          NENHUM: { label: 'Sem Ocorrências', bg: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
                          LEVE: { label: 'Impacto Leve', bg: 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' },
                          MODERADO: { label: 'Impacto Moderado', bg: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
                          CRITICO: { label: 'Crítico / Alerta', bg: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300' }
                        };
                        const badge = impactoBadge[item.impactoTelhado] || impactoBadge.NENHUM;

                        return (
                          <tr 
                            key={`${item.data}-${idx}`} 
                            className="text-xs odd:bg-white even:bg-slate-50/70 dark:odd:bg-slate-900 dark:even:bg-slate-850/50 hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition"
                          >
                            <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700/80 text-center font-mono">
                              {item.dataFmt}
                            </td>
                            <td className="px-4 py-2.5 whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700/80 text-center">
                              <span className="font-mono font-black text-sm text-blue-600 dark:text-blue-400">
                                {item.chuvaMm} mm
                              </span>
                            </td>
                            <td className="px-4 py-2.5 whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700/80 text-center font-medium text-slate-700 dark:text-slate-300">
                              {item.intensidadeChuva || '—'}
                            </td>
                            <td className="px-4 py-2.5 whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700/80 text-center">
                              <span className={`font-bold ${item.goteirasReportadas > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}`}>
                                {item.goteirasReportadas} {item.goteirasReportadas === 1 ? 'goteira' : 'goteiras'}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700/80 text-center text-emerald-600 dark:text-emerald-400 font-bold">
                              {item.goteirasReparadasNoDia > 0 ? `${item.goteirasReparadasNoDia} reparadas` : '—'}
                            </td>
                            <td className="px-4 py-2.5 whitespace-nowrap border-b border-r border-slate-300 dark:border-slate-700/80 text-center">
                              <span className={`text-[10px] font-black px-2.5 py-0.5 rounded-none ${badge.bg}`}>
                                {badge.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

        </div>
      )}

      {/* MODAL DE NOVO APONTAMENTO DE CHUVA */}
      <NovoRegistroChuvaModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingRecord(null);
        }}
        onSave={async (registro) => {
          if (editingRecord) {
            await onUpdatePluv(editingRecord.id, registro);
          } else {
            await onAddPluv(registro);
          }
        }}
        editingRecord={editingRecord}
        proximoNumero={registrosPluv.length + 1}
      />

      {/* ========================================================================= */}
      {/* MODAL POP-UP CENTRALIZADO: DETALHAMENTO DO DIA (PUXADO PARA FRENTE) */}
      {/* ========================================================================= */}
      {selectedDiaCalendario && (() => {
        const rawDate = selectedDiaCalendario.data || (selectedDiaCalendario as any).dataVerificacao || (selectedDiaCalendario as any).dataSolicitacao || '';
        const medicaoReal = rawDate ? registrosPluv.find(r => r.data === rawDate) : undefined;
        const goteirasNoDia = rawDate 
          ? recordsGoteiras.filter(g => g.dataVerificacao === rawDate || g.dataSolicitacao === rawDate)
          : [];
        const isRisco = selectedDiaCalendario.janelaManutencao === 'RISCO_CHUVA';
        const isAtencao = selectedDiaCalendario.janelaManutencao === 'ATENCAO';
        const parts = rawDate ? rawDate.split('-') : [];
        const ano = parts[0] || String(new Date().getFullYear());
        const mes = parts[1] || String(new Date().getMonth() + 1).padStart(2, '0');
        const diaNum = parts[2] || String(new Date().getDate()).padStart(2, '0');
        const nomesMeses = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
        const mesIdx = Math.max(0, Math.min(11, Number(mes) - 1));
        const dataPorExtenso = `${diaNum} de ${nomesMeses[mesIdx]} de ${ano}`;

        return (
          <div 
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-in fade-in duration-200"
            onClick={() => setSelectedDiaCalendario(null)}
          >
            <div 
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header do Pop-up */}
              <div className="p-5 bg-gradient-to-r from-slate-50 to-blue-50/50 dark:from-slate-800/80 dark:to-slate-850 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-2xl shadow-sm ${
                    isRisco 
                      ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400' 
                      : isAtencao 
                      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400' 
                      : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                  }`}>
                    {renderWeatherIcon(selectedDiaCalendario.iconeClima || 'Cloud', 28)}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                        {dataPorExtenso}
                      </h3>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                        {selectedDiaCalendario.diaSemana || 'Dia'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      <MapPin size={12} />
                      <span>{localizacaoAtual.cidade} - {localizacaoAtual.estado}</span>
                      <span>•</span>
                      <span className="font-semibold text-blue-600 dark:text-blue-400">
                        {provedorClima === 'windy' ? '🌪️ Windy (ECMWF IFS)' : '🔵 Meteoblue (MultiModel)'}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedDiaCalendario(null)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition cursor-pointer"
                  title="Fechar"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Corpo do Pop-up */}
              <div className="p-5 sm:p-6 space-y-4 max-h-[75vh] overflow-y-auto custom-scrollbar">
                
                {/* Condição Principal & Temperaturas */}
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div>
                    <span className="text-[11px] uppercase font-black text-slate-400 tracking-wider">Condição Prevista</span>
                    <p className="text-sm font-black text-slate-900 dark:text-white">{selectedDiaCalendario.descricaoClima || 'Condição Estável'}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] uppercase font-black text-slate-400 tracking-wider">Temperatura</span>
                    <p className="text-sm font-mono font-black text-slate-900 dark:text-white">
                      <span className="text-rose-500">{selectedDiaCalendario.temperaturaMax ?? 28}°C</span>
                      <span className="text-slate-400 mx-1">/</span>
                      <span className="text-blue-500">{selectedDiaCalendario.temperaturaMin ?? 18}°C</span>
                    </p>
                  </div>
                </div>

                {/* Métricas de Chuva */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/40">
                    <span className="text-[11px] font-bold text-blue-700 dark:text-blue-300 block">Precipitação Estimada</span>
                    <span className="text-xl font-mono font-black text-blue-600 dark:text-blue-400">
                      {selectedDiaCalendario.precipitacaoMm ?? 0} mm
                    </span>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-cyan-50/70 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-900/40">
                    <span className="text-[11px] font-bold text-cyan-700 dark:text-cyan-300 block">Probabilidade de Chuva</span>
                    <span className="text-xl font-mono font-black text-cyan-600 dark:text-cyan-400">
                      {selectedDiaCalendario.probabilidadeChuvaPercent ?? 0}%
                    </span>
                  </div>
                </div>

                {/* Janela Horária Prevista de Chuva (Início e Término) */}
                <div className="p-3.5 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60">
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-indigo-900 dark:text-indigo-200">
                      <Clock size={15} className="text-indigo-600 dark:text-indigo-400" />
                      <span>Janela Horária Prevista de Chuva</span>
                    </div>
                    {selectedDiaCalendario.janelaHorariaChuva && selectedDiaCalendario.janelaHorariaChuva !== 'Sem chuva prevista' && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-200/80 dark:bg-indigo-900/80 text-indigo-800 dark:text-indigo-200">
                        Horário Provável
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="text-xs font-bold text-indigo-950 dark:text-indigo-100">
                      {selectedDiaCalendario.janelaHorariaChuva && selectedDiaCalendario.janelaHorariaChuva !== 'Sem chuva prevista' ? (
                        <span>🌧️ Precipitação estimada {selectedDiaCalendario.janelaHorariaChuva}</span>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400 font-normal">☀️ Sem ocorrência prevista de chuva para as 24h deste dia.</span>
                      )}
                    </div>
                    {selectedDiaCalendario.horarioInicioChuva && selectedDiaCalendario.horarioTerminoChuva && (
                      <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold shrink-0">
                        <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 shadow-2xs">
                          Início: {selectedDiaCalendario.horarioInicioChuva}
                        </span>
                        <span className="text-slate-400">→</span>
                        <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 shadow-2xs">
                          Término: {selectedDiaCalendario.horarioTerminoChuva}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Classificação Operacional e NR-35 */}
                <div className={`p-4 rounded-2xl border ${
                  isRisco
                    ? 'bg-rose-50/80 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60'
                    : isAtencao
                    ? 'bg-amber-50/80 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60'
                    : 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60'
                }`}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                      Janela Operacional de Telhado (NR-35)
                    </span>
                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md ${
                      isRisco ? 'bg-rose-600 text-white' : isAtencao ? 'bg-amber-600 text-white' : 'bg-emerald-600 text-white'
                    }`}>
                      {isRisco ? 'Risco de Chuva' : isAtencao ? 'Atenção Operacional' : 'Janela Ideal'}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300 leading-relaxed">
                    {selectedDiaCalendario.alertaMensagem || 'Tempo estável. Realize inspeções rotineiras de telhado e calhas.'}
                  </p>
                </div>

                {/* Apontamentos do Armazém */}
                <div className="space-y-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
                    Apontamentos do Armazém Nesta Data
                  </span>

                  {medicaoReal ? (
                    <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <Droplets size={16} className="text-blue-500" />
                        <span className="font-bold text-slate-800 dark:text-slate-200">Pluviômetro Físico Central:</span>
                      </div>
                      <span className="font-mono font-black text-blue-600 dark:text-blue-400">
                        {medicaoReal.volumeMm} mm medidos ({medicaoReal.hora || 'Leitura diária'})
                      </span>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 text-[11px] text-slate-400">
                      Nenhuma medição manual de pluviômetro registrada para este dia.
                    </div>
                  )}

                  {goteirasNoDia.length > 0 ? (
                    <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs">
                      <div className="flex items-center justify-between font-bold text-rose-700 dark:text-rose-300 mb-1">
                        <div className="flex items-center gap-1.5">
                          <AlertTriangle size={14} />
                          <span>Goteiras Detectadas: {goteirasNoDia.length} ponto(s)</span>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        Registros de verificação ou prazo de conserto de goteira vinculados a esta data.
                      </p>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 text-[11px] text-slate-400">
                      Nenhuma ocorrência de goteira vinculada a este dia.
                    </div>
                  )}
                </div>

              </div>

              {/* Rodapé do Modal com Ações */}
              <div className="p-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDiaCalendario(null);
                    setIsRadarModalOpen(true);
                  }}
                  className="px-3 py-2 rounded-xl bg-orange-100 hover:bg-orange-200 dark:bg-orange-950/50 dark:hover:bg-orange-900/50 text-orange-700 dark:text-orange-300 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <span>🛰️</span>
                  <span>Ver no Radar Windy</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedDiaCalendario(null)}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-bold transition cursor-pointer"
                >
                  Fechar Detalhes
                </button>
              </div>

            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL DO RADAR WINDY AO VIVO */}
      {/* ========================================================================= */}
      {isRadarModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-5 animate-in fade-in duration-200"
          onClick={() => setIsRadarModalOpen(false)}
        >
          <div 
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-5xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header do Radar */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-orange-500/10 via-amber-500/5 to-slate-900/10 dark:from-orange-950/40 dark:to-slate-850 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-600 text-white shadow-sm">
                  <Wind size={22} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                      Radar Meteorológico ao Vivo - Windy
                    </h3>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-300">
                      ECMWF Interativo
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Monitoramento dinâmico de nuvens, chuvas e frentes frias sobre as coordenadas de <span className="font-bold text-slate-700 dark:text-slate-300">{localizacaoAtual.nome}</span> ({localizacaoAtual.latitude.toFixed(4)}, {localizacaoAtual.longitude.toFixed(4)})
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsRadarModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800 transition cursor-pointer"
                title="Fechar Radar"
              >
                <X size={20} />
              </button>
            </div>

            {/* Iframe Interativo do Windy */}
            <div className="flex-1 min-h-[480px] sm:min-h-[540px] bg-slate-950 relative">
              <iframe
                title="Radar Windy da Unidade"
                width="100%"
                height="100%"
                src={`https://embed.windy.com/embed.html?type=map&location=coordinates&metricRain=mm&metricTemp=°C&metricWind=km%2Fh&zoom=8&overlay=rain&product=ecmwf&level=surface&lat=${localizacaoAtual.latitude}&lon=${localizacaoAtual.longitude}`}
                frameBorder="0"
                className="w-full h-full min-h-[480px] sm:min-h-[540px]"
                loading="lazy"
              />
            </div>

            {/* Rodapé Informativo */}
            <div className="p-3 sm:p-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <Info size={14} className="text-blue-500 shrink-0" />
                <span>Utilize a barra de reprodução e camadas do mapa para simular nuvens e trajetórias de chuva em tempo real.</span>
              </div>
              <button
                type="button"
                onClick={() => setIsRadarModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-bold transition cursor-pointer self-end sm:self-auto"
              >
                Fechar Radar
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE ALERTAS METEOROLÓGICOS WHATSAPP (DEFESA CIVIL) */}
      {/* ========================================================================= */}
      <GoteirasAlertasWhatsAppModal
        isOpen={isAlertasModalOpen}
        onClose={() => setIsAlertasModalOpen(false)}
        previsao={previsao}
        localizacao={localizacaoAtual}
      />

      {/* ========================================================================= */}
      {/* MODAL DE APONTAMENTO DE CHUVA (NOVO / EDITAR) */}
      {/* ========================================================================= */}
      <NovoRegistroChuvaModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingRecord(null);
        }}
        onSave={async (registro) => {
          if (editingRecord) {
            await onUpdatePluv(editingRecord.id, registro);
          } else {
            await onAddPluv(registro);
          }
          setIsModalOpen(false);
          setEditingRecord(null);
        }}
        editingRecord={editingRecord}
        proximoNumero={registrosPluv.length + 1}
      />

      {/* ========================================================================= */}
      {/* MODAL DE AUTORIZAÇÃO POR SENHA MESTRE */}
      {/* ========================================================================= */}
      <GoteirasSenhaModal
        isOpen={senhaModalConfig.isOpen}
        onClose={() => setSenhaModalConfig(prev => ({ ...prev, isOpen: false }))}
        onSuccess={senhaModalConfig.onSuccess}
        acaoNome={senhaModalConfig.acaoNome}
        descricao={senhaModalConfig.descricao}
        onLogTentativa={(sucesso, acaoNome) => {
          if (onRegistrarLog) {
            onRegistrarLog(
              'SEGURANCA',
              `${sucesso ? 'Acesso autorizado com senha mestre' : 'Tentativa de senha INCORRETA'}: ${acaoNome}`,
              undefined,
              { sucesso, modulo: 'Pluviometria e Clima' }
            );
          }
        }}
      />

      {/* ========================================================================= */}
      {/* MODAL DE RELATÓRIO PLUVIOMÉTRICO E CLIMÁTICO (PDF / EXCEL - Item 6 e 9) */}
      {/* ========================================================================= */}
      <GoteirasPluviometroRelatorioModal
        isOpen={isRelatorioModalOpen}
        onClose={() => setIsRelatorioModalOpen(false)}
        registrosPluv={registrosPluv}
        recordsGoteiras={recordsGoteiras}
      />
    </div>
  );
};
