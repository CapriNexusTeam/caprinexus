import React, { useState, useMemo } from 'react';
import { ProductionEntry } from '../../types';
import { timeToHours, hoursToTime, loadRebeneficioTarget } from '../../services/warehouseData';
import { exportBoletimDiarioPDF, prepareBoletimDiarioData, BoletimDiarioSectorItem, MatrizTerceiroClienteItem, TotaisAtividadesTerceiros, VolumeResumoGeralPdf } from '../../services/pdfExportService';
import { 
  FileText, 
  Calendar, 
  Download, 
  Copy, 
  Check, 
  TrendingUp, 
  Clock, 
  Layers, 
  Share2,
  Building2,
  Users,
  Award,
  Coffee,
  Truck,
  Package,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  X,
  CheckCircle2,
  AlertCircle,
  ArrowUpRight,
  Scale
} from 'lucide-react';

interface WarehouseReportsTabProps {
  entries: ProductionEntry[];
  selectedDate: string;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

export const WarehouseReportsTab: React.FC<WarehouseReportsTabProps> = ({
  entries,
  selectedDate,
  addNotification,
}) => {
  // Data de referência do Relatório Diário
  const [currentDate, setCurrentDate] = useState<string>(() => {
    if (selectedDate) return selectedDate;
    return new Date().toISOString().slice(0, 10);
  });

  // Filtro de Terceiro para o Relatório Diário e PDF
  const [selectedTerceiro, setSelectedTerceiro] = useState<string>('TODOS');

  // Atualiza se selectedDate mudar externamente
  React.useEffect(() => {
    if (selectedDate) {
      setCurrentDate(selectedDate);
    }
  }, [selectedDate]);

  // Controles de navegação de dia
  const handlePrevDay = () => {
    const d = new Date(currentDate + 'T12:00:00');
    d.setDate(d.getDate() - 1);
    setCurrentDate(d.toISOString().slice(0, 10));
  };

  const handleNextDay = () => {
    const d = new Date(currentDate + 'T12:00:00');
    d.setDate(d.getDate() + 1);
    setCurrentDate(d.toISOString().slice(0, 10));
  };

  const handleToday = () => {
    setCurrentDate(new Date().toISOString().slice(0, 10));
  };

  // Helper seguro para extrair quantidade de sacas
  const getCleanSacas = (c: ProductionEntry): number => {
    let val = Number(c.qtddSacas);
    if (isNaN(val) || val <= 0) return 0;
    if (val > 1000000) {
      const s = String(val);
      const match = s.match(/^(\d{1,5})0{6,}\d*$/);
      return match ? parseInt(match[1], 10) : parseInt(s.slice(0, 4), 10);
    }
    return Math.round(val);
  };

  // Filtros temporais
  const currentMonth = currentDate.slice(0, 7);
  const currentYear = currentDate.slice(0, 4);

  const dayEntries = useMemo(() => {
    return entries.filter(e => e.data === currentDate);
  }, [entries, currentDate]);

  const monthEntries = useMemo(() => {
    return entries.filter(e => e.data && e.data.startsWith(currentMonth));
  }, [entries, currentMonth]);

  const yearEntries = useMemo(() => {
    return entries.filter(e => e.data && e.data.startsWith(currentYear));
  }, [entries, currentYear]);

  // Semana de Domingo a Sábado (solicitado expressamente no áudio)
  const { semanaPeriodoStr, weekEntries } = useMemo(() => {
    const [y, m, d] = currentDate.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d, 12, 0, 0);
    const dayOfWeek = dateObj.getDay(); // 0 é Domingo, 6 é Sábado
    const sunday = new Date(dateObj);
    sunday.setDate(dateObj.getDate() - dayOfWeek);
    const saturday = new Date(sunday);
    saturday.setDate(sunday.getDate() + 6);

    const sSun = sunday.toISOString().slice(0, 10);
    const sSat = saturday.toISOString().slice(0, 10);

    const formatShort = (dt: Date) => {
      const dd = String(dt.getDate()).padStart(2, '0');
      const mm = String(dt.getMonth() + 1).padStart(2, '0');
      return `${dd}/${mm}`;
    };

    const semanaStr = `${formatShort(sunday)} (Dom) a ${formatShort(saturday)} (Sáb)`;
    const wEntries = entries.filter(e => e.data && e.data >= sSun && e.data <= sSat);

    return {
      semanaPeriodoStr: semanaStr,
      weekEntries: wEntries,
    };
  }, [entries, currentDate]);

  // 8 Setores e Atividades Operacionais do Dia
  const sectorCards: (BoletimDiarioSectorItem & { themeColor: string; icon: React.ReactNode; clientes: string[] })[] = useMemo(() => {
    const activityConfigs = [
      {
        title: 'RECEBIMENTO',
        category: 'RECEBIMENTO',
        match: ['RECEBIMENTO'],
        themeColor: 'emerald',
        icon: <ArrowUpRight size={18} className="text-emerald-400" />
      },
      {
        title: 'REBENEFÍCIO (PRODUÇÃO)',
        category: 'REBENEFÍCIO',
        match: ['REBENEFÍCIO (PRODUÇÃO)'],
        themeColor: 'amber',
        icon: <Coffee size={18} className="text-amber-400" />
      },
      {
        title: 'REBENEFÍCIO (REPASSE)',
        category: 'REBENEFÍCIO',
        match: ['REBENEFÍCIO (REPASSE)'],
        themeColor: 'rose',
        icon: <Coffee size={18} className="text-rose-400" />
      },
      {
        title: 'EMBALAGEM (STICKERS / VDP)',
        category: 'EMBALAGEM',
        match: ['EMBALAGEM (STICKERS / VDP)', 'APLICAÇÃO DE STICKERS', 'APLICAÇÃO DE VDP', 'STICKERS', 'VDP', 'TICKER BPP'],
        themeColor: 'purple',
        icon: <Package size={18} className="text-purple-400" />
      },
      {
        title: 'EXPEDIÇÃO (PILHA SIMPLES)',
        category: 'EXPEDIÇÃO',
        match: ['EXPEDIÇÃO (PILHA SIMPLES)', 'PILHA SIMPLES', 'PILHA SIMPLES (LIGA)'],
        themeColor: 'teal',
        icon: <Layers size={18} className="text-teal-400" />
      },
      {
        title: 'EXPEDIÇÃO (ENSAQUE)',
        category: 'EXPEDIÇÃO',
        match: ['EXPEDIÇÃO (ENSAQUE)', 'ENSAQUE', 'EXPEDIÇÃO DO PACKING', 'PACKING'],
        themeColor: 'teal',
        icon: <Layers size={18} className="text-teal-400" />
      },
      {
        title: 'EXPEDIÇÃO (EMBARQUE)',
        category: 'EXPEDIÇÃO',
        match: ['EXPEDIÇÃO (EMBARQUE)', 'EMBARQUE', 'EXPEDIÇÃO DO BOX', 'BOX'],
        themeColor: 'teal',
        icon: <Truck size={18} className="text-teal-400" />
      },
      {
        title: 'EMBALAGEM (COLETA / VÁCUO)',
        category: 'EMBALAGEM',
        match: ['EMBALAGEM (COLETA / VÁCUO)', 'COLETA', 'VÁCUO'],
        themeColor: 'purple',
        icon: <Package size={18} className="text-purple-400" />
      },
    ];

    const rebenTarget = loadRebeneficioTarget();

    return activityConfigs.map(cfg => {
      const matched = dayEntries.filter(e => {
        const actUpper = (e.atividade || '').toUpperCase();
        return cfg.match.some(m => actUpper.includes(m.toUpperCase()));
      });

      const producaoTotal = matched.reduce((acc, curr) => acc + getCleanSacas(curr), 0);
      const isRebeneficioProd = cfg.title === 'REBENEFÍCIO (PRODUÇÃO)';
      const isRepasse = cfg.title === 'REBENEFÍCIO (REPASSE)';
      const isRecebimento = cfg.title === 'RECEBIMENTO';

      let horasProdDec = 0;
      let horasSemProdDec = 0;
      let colaboradores = 0;

      if (cfg.category === 'EMBALAGEM') {
        const rawHorasProd = matched.reduce((acc, curr) => acc + timeToHours(curr.horasProducao), 0);
        const entryWithJornada = matched.find(m => m.jornadaTotal && m.jornadaTotal !== '00:00') ||
          dayEntries.find(m => m.jornadaTotal && m.jornadaTotal !== '00:00');
        const jornadaD8 = entryWithJornada ? timeToHours(entryWithJornada.jornadaTotal!) : 8.8;
        horasProdDec = Math.min(jornadaD8, rawHorasProd);
        horasSemProdDec = Math.max(0, jornadaD8 - horasProdDec);
        colaboradores = matched.length > 0 ? Math.max(...matched.map(m => m.numColab || 0), 1) : 0;
      } else {
        horasProdDec = matched.reduce((acc, curr) => acc + timeToHours(curr.horasProducao), 0);
        horasSemProdDec = matched.reduce((acc, curr) => acc + timeToHours(curr.horasSemProducao), 0);
        colaboradores = matched.reduce((acc, curr) => acc + (curr.numColab || 0), 0);
      }

      const qtddSacaHora = horasProdDec > 0 ? Math.round(producaoTotal / horasProdDec) : 0;

      let eficiencia = 0;
      if (cfg.category === 'REBENEFÍCIO') {
        const metaHora = rebenTarget.metaPorHora || 64;
        const metaPorColabHora = metaHora / 3;
        const denominador = matched.reduce((acc, curr) => {
          const hProd = timeToHours(curr.horasProducao);
          const hSem = timeToHours(curr.horasSemProducao);
          let tot = hProd + hSem;
          if (tot === 0 && curr.jornadaTotal) tot = timeToHours(curr.jornadaTotal);
          const col = curr.numColab || 1;
          return acc + (tot * metaPorColabHora * col);
        }, 0);
        eficiencia = denominador > 0 ? Math.round((producaoTotal / denominador) * 100) : 0;
      } else {
        const totalJornada = horasProdDec + horasSemProdDec;
        eficiencia = totalJornada > 0 ? Math.min(100, Math.round((horasProdDec / totalJornada) * 100)) : 0;
      }

      const clientes = Array.from(new Set(matched.map(m => m.clienteTerceiro).filter(Boolean))) as string[];
      const rawDetalhes = matched.map(m => m.detalhes).filter(d => d && d !== '-' && d !== 'SEM MOVIMENTAÇÕES NO DIA').join(' | ');
      const detalhes = rawDetalhes || 'SEM MOVIMENTAÇÕES NO DIA';

      let statusText = 'Sem Movimentações';
      if (producaoTotal > 0) {
        if (isRecebimento) statusText = `Recebido: ${producaoTotal.toLocaleString('pt-BR')} sc`;
        else if (isRepasse) statusText = `Retrabalho (${producaoTotal.toLocaleString('pt-BR')} sc)`;
        else if (isRebeneficioProd) {
          if (rebenTarget.metaDiaria > 0 && producaoTotal >= rebenTarget.metaDiaria) {
            statusText = `Meta Atingida (${rebenTarget.metaDiaria.toLocaleString('pt-BR')} sc)`;
          } else if (rebenTarget.metaDiaria > 0) {
            statusText = rawDetalhes.length >= 3 ? `Justificado (${producaoTotal.toLocaleString('pt-BR')}/${rebenTarget.metaDiaria.toLocaleString('pt-BR')} sc)` : `Abaixo da Meta (${producaoTotal.toLocaleString('pt-BR')}/${rebenTarget.metaDiaria.toLocaleString('pt-BR')} sc)`;
          } else {
            statusText = `Produzido: ${producaoTotal.toLocaleString('pt-BR')} sc`;
          }
        } else {
          statusText = `Atendido: ${producaoTotal.toLocaleString('pt-BR')} sc`;
        }
      }

      return {
        title: cfg.title,
        category: cfg.category,
        themeColor: cfg.themeColor,
        icon: cfg.icon,
        producaoTotal,
        qtddSacaHora,
        horasComProd: hoursToTime(horasProdDec),
        horasSemProd: hoursToTime(horasSemProdDec),
        colaboradores,
        eficiencia,
        statusText,
        detalhes,
        clientes
      };
    });
  }, [dayEntries]);

  // Totais Gerais
  const totalDia = useMemo(() => sectorCards.reduce((acc, c) => acc + c.producaoTotal, 0), [sectorCards]);
  const volumeProprioDia = useMemo(() => {
    return dayEntries.filter(e => e.tipoOperacao !== 'TERCEIRO').reduce((acc, curr) => acc + getCleanSacas(curr), 0);
  }, [dayEntries]);
  const totalMes = useMemo(() => monthEntries.reduce((acc, curr) => acc + getCleanSacas(curr), 0), [monthEntries]);
  const totalAno = useMemo(() => yearEntries.reduce((acc, curr) => acc + getCleanSacas(curr), 0), [yearEntries]);

  // Pódio de Movimentações do Dia (Top atividades do dia)
  const podiumDia = useMemo(() => {
    return sectorCards
      .filter(c => c.producaoTotal > 0)
      .map(c => ({ name: c.title, volume: c.producaoTotal }))
      .sort((a, b) => b.volume - a.volume);
  }, [sectorCards]);

  // Pódio da Semana (Semana de Domingo a Sábado)
  const podiumSemana = useMemo(() => {
    const activityNames = [
      'RECEBIMENTO',
      'REBENEFÍCIO (PRODUÇÃO)',
      'REBENEFÍCIO (REPASSE)',
      'EMBALAGEM (STICKERS / VDP)',
      'EXPEDIÇÃO (PILHA SIMPLES)',
      'EXPEDIÇÃO (ENSAQUE)',
      'EXPEDIÇÃO (EMBARQUE)',
      'EMBALAGEM (COLETA / VÁCUO)',
    ];

    const matchers: Record<string, string[]> = {
      'RECEBIMENTO': ['RECEBIMENTO'],
      'REBENEFÍCIO (PRODUÇÃO)': ['REBENEFÍCIO (PRODUÇÃO)'],
      'REBENEFÍCIO (REPASSE)': ['REBENEFÍCIO (REPASSE)'],
      'EMBALAGEM (STICKERS / VDP)': ['EMBALAGEM (STICKERS / VDP)', 'APLICAÇÃO DE STICKERS', 'APLICAÇÃO DE VDP', 'STICKERS', 'VDP', 'TICKER BPP'],
      'EXPEDIÇÃO (PILHA SIMPLES)': ['EXPEDIÇÃO (PILHA SIMPLES)', 'PILHA SIMPLES', 'PILHA SIMPLES (LIGA)'],
      'EXPEDIÇÃO (ENSAQUE)': ['EXPEDIÇÃO (ENSAQUE)', 'ENSAQUE', 'EXPEDIÇÃO DO PACKING', 'PACKING'],
      'EXPEDIÇÃO (EMBARQUE)': ['EXPEDIÇÃO (EMBARQUE)', 'EMBARQUE', 'EXPEDIÇÃO DO BOX', 'BOX'],
      'EMBALAGEM (COLETA / VÁCUO)': ['EMBALAGEM (COLETA / VÁCUO)', 'COLETA', 'VÁCUO'],
    };

    const result = activityNames.map(act => {
      const match = matchers[act];
      const items = weekEntries.filter(e => {
        const aUpper = (e.atividade || '').toUpperCase();
        return match.some(m => aUpper.includes(m.toUpperCase()));
      });
      const vol = items.reduce((acc, curr) => acc + getCleanSacas(curr), 0);
      return { name: act, volume: vol };
    });

    return result.filter(r => r.volume > 0).sort((a, b) => b.volume - a.volume);
  }, [weekEntries]);

  // Rebenefício Info
  const rebeneficioInfo = useMemo(() => {
    const prod = sectorCards[1]?.producaoTotal || 0;
    const rep = sectorCards[2]?.producaoTotal || 0;
    const tot = prod + rep;
    const taxaRetrabalho = tot > 0 ? Math.round((rep / tot) * 100) : 0;
    const target = loadRebeneficioTarget();
    return {
      producao: prod,
      repasse: rep,
      metaDiaria: target.metaDiaria || 800,
      taxaRetrabalho
    };
  }, [sectorCards]);

  // Helper de categorização de atividade de terceiros
  const categorizeTerceiroAtividade = (atividadeStr: string): 'recebimento' | 'rebeneficio' | 'pilhaSimples' | 'ensaque' | 'embarque' | 'outros' => {
    const a = (atividadeStr || '').toUpperCase();
    if (a.includes('RECEB')) return 'recebimento';
    if (a.includes('REBENEF')) return 'rebeneficio';
    if (a.includes('PILHA') || a.includes('LIGA')) return 'pilhaSimples';
    if (a.includes('ENSAQ') || a.includes('PACKING')) return 'ensaque';
    if (a.includes('EMBARQ') || a.includes('BOX')) return 'embarque';
    return 'outros';
  };

  // Terceiros e Parceiros (Dia, Mês e Acumulado Ano por Cliente com Matriz por Atividade)
  const terceirosData = useMemo(() => {
    // 1. Movimentações do Dia de Terceiros
    const diaTercEntries = dayEntries.filter(e => e.tipoOperacao === 'TERCEIRO').map(e => ({
      cliente: e.clienteTerceiro || 'Terceiro Não Especificado',
      atividade: e.atividade || '-',
      sacas: getCleanSacas(e),
      guia: e.numGuia || '-',
      detalhes: e.detalhes || '-'
    }));

    const volumeDia = diaTercEntries.reduce((acc, curr) => acc + curr.sacas, 0);

    // 2. Volume do Mês de Terceiros
    const mesTercEntries = monthEntries.filter(e => e.tipoOperacao === 'TERCEIRO');
    const volumeMes = mesTercEntries.reduce((acc, curr) => acc + getCleanSacas(curr), 0);

    // 3. Acumulado do Ano Separado por Cliente e Matriz de Atividades
    const anoTercEntries = yearEntries.filter(e => e.tipoOperacao === 'TERCEIRO');
    const volumeAno = anoTercEntries.reduce((acc, curr) => acc + getCleanSacas(curr), 0);

    const clientActivityMap = new Map<string, {
      cliente: string;
      recebimento: number;
      rebeneficio: number;
      pilhaSimples: number;
      ensaque: number;
      embarque: number;
      outros: number;
      total: number;
    }>();

    anoTercEntries.forEach(e => {
      const cli = (e.clienteTerceiro || 'Não Especificado').trim();
      const sacas = getCleanSacas(e);
      const cat = categorizeTerceiroAtividade(e.atividade || '');

      let item = clientActivityMap.get(cli);
      if (!item) {
        item = {
          cliente: cli,
          recebimento: 0,
          rebeneficio: 0,
          pilhaSimples: 0,
          ensaque: 0,
          embarque: 0,
          outros: 0,
          total: 0,
        };
        clientActivityMap.set(cli, item);
      }

      item[cat] += sacas;
      item.total += sacas;
    });

    const matrizClientesAno: MatrizTerceiroClienteItem[] = Array.from(clientActivityMap.values())
      .map(item => ({
        ...item,
        participacao: volumeAno > 0 ? Number(((item.total / volumeAno) * 100).toFixed(1)) : 0,
      }))
      .sort((a, b) => b.total - a.total);

    const totaisAtividadesAno: TotaisAtividadesTerceiros = {
      recebimento: matrizClientesAno.reduce((acc, c) => acc + c.recebimento, 0),
      rebeneficio: matrizClientesAno.reduce((acc, c) => acc + c.rebeneficio, 0),
      pilhaSimples: matrizClientesAno.reduce((acc, c) => acc + c.pilhaSimples, 0),
      ensaque: matrizClientesAno.reduce((acc, c) => acc + c.ensaque, 0),
      embarque: matrizClientesAno.reduce((acc, c) => acc + c.embarque, 0),
      outros: matrizClientesAno.reduce((acc, c) => acc + c.outros, 0),
      totalGeral: volumeAno,
    };

    const acumuladoAnoClientes = matrizClientesAno.map(c => ({
      cliente: c.cliente,
      sacas: c.total,
      participacao: c.participacao,
    }));

    return {
      diaEntries: diaTercEntries,
      volumeDia,
      volumeMes,
      volumeAno,
      acumuladoAnoClientes,
      matrizClientesAno,
      totaisAtividadesAno,
    };
  }, [dayEntries, monthEntries, yearEntries]);

  // Resumo Geral de Movimentação (Capricórnio vs Terceiros: Dia, Mês, Ano)
  const volumeResumoGeral: VolumeResumoGeralPdf = useMemo(() => {
    const capDia = dayEntries.filter(e => e.tipoOperacao !== 'TERCEIRO').reduce((acc, curr) => acc + getCleanSacas(curr), 0);
    const capMes = monthEntries.filter(e => e.tipoOperacao !== 'TERCEIRO').reduce((acc, curr) => acc + getCleanSacas(curr), 0);
    const capAno = yearEntries.filter(e => e.tipoOperacao !== 'TERCEIRO').reduce((acc, curr) => acc + getCleanSacas(curr), 0);

    const totDia = capDia + terceirosData.volumeDia;
    const totMes = capMes + terceirosData.volumeMes;
    const totAno = capAno + terceirosData.volumeAno;

    return {
      capricornio: {
        dia: capDia,
        mes: capMes,
        ano: capAno,
        shareDia: totDia > 0 ? Number(((capDia / totDia) * 100).toFixed(1)) : 0,
      },
      terceiros: {
        dia: terceirosData.volumeDia,
        mes: terceirosData.volumeMes,
        ano: terceirosData.volumeAno,
        shareDia: totDia > 0 ? Number(((terceirosData.volumeDia / totDia) * 100).toFixed(1)) : 0,
      },
      total: {
        dia: totDia,
        mes: totMes,
        ano: totAno,
      },
    };
  }, [dayEntries, monthEntries, yearEntries, terceirosData.volumeDia, terceirosData.volumeMes, terceirosData.volumeAno]);

  // Lista única de clientes terceiros para filtro
  const uniqueTerceiros = useMemo(() => {
    const set = new Set<string>();
    entries.forEach(e => {
      if (e.tipoOperacao === 'TERCEIRO' && e.clienteTerceiro && e.clienteTerceiro.trim()) {
        set.add(e.clienteTerceiro.trim());
      }
    });
    return Array.from(set).sort();
  }, [entries]);

  // Detalhamento Individual dos Terceiros (Dia, Mês, Ano e % Participação)
  const detalhamentoTerceirosList = useMemo(() => {
    const clientSet = new Set<string>();
    yearEntries.filter(e => e.tipoOperacao === 'TERCEIRO').forEach(e => {
      const c = (e.clienteTerceiro || '').trim();
      if (c) clientSet.add(c);
    });
    monthEntries.filter(e => e.tipoOperacao === 'TERCEIRO').forEach(e => {
      const c = (e.clienteTerceiro || '').trim();
      if (c) clientSet.add(c);
    });
    dayEntries.filter(e => e.tipoOperacao === 'TERCEIRO').forEach(e => {
      const c = (e.clienteTerceiro || '').trim();
      if (c) clientSet.add(c);
    });

    const clients = Array.from(clientSet);
    if (clients.length === 0 && (terceirosData.volumeAno > 0 || terceirosData.volumeMes > 0 || terceirosData.volumeDia > 0)) {
      clients.push('Terceiro Não Especificado');
    }

    const items = clients.map(cli => {
      const vDia = dayEntries
        .filter(e => e.tipoOperacao === 'TERCEIRO' && ((e.clienteTerceiro || '').trim() === cli || (!e.clienteTerceiro && cli === 'Terceiro Não Especificado')))
        .reduce((acc, curr) => acc + getCleanSacas(curr), 0);

      const vMes = monthEntries
        .filter(e => e.tipoOperacao === 'TERCEIRO' && ((e.clienteTerceiro || '').trim() === cli || (!e.clienteTerceiro && cli === 'Terceiro Não Especificado')))
        .reduce((acc, curr) => acc + getCleanSacas(curr), 0);

      const vAno = yearEntries
        .filter(e => e.tipoOperacao === 'TERCEIRO' && ((e.clienteTerceiro || '').trim() === cli || (!e.clienteTerceiro && cli === 'Terceiro Não Especificado')))
        .reduce((acc, curr) => acc + getCleanSacas(curr), 0);

      const partAno = terceirosData.volumeAno > 0 ? Number(((vAno / terceirosData.volumeAno) * 100).toFixed(1)) : 0;

      return {
        cliente: cli,
        volumeDia: vDia,
        volumeMes: vMes,
        volumeAno: vAno,
        participacaoAno: partAno,
      };
    }).sort((a, b) => b.volumeAno - a.volumeAno || b.volumeMes - a.volumeMes || b.volumeDia - a.volumeDia);

    if (selectedTerceiro && selectedTerceiro !== 'TODOS' && selectedTerceiro !== 'ALL') {
      return items.filter(i => i.cliente.trim().toLowerCase() === selectedTerceiro.trim().toLowerCase());
    }
    return items;
  }, [dayEntries, monthEntries, yearEntries, terceirosData.volumeAno, terceirosData.volumeMes, terceirosData.volumeDia, selectedTerceiro]);

  // Gerador de Texto Formatado para WhatsApp (Estrutura Exata Solicitada pelo Usuário)
  const generateWhatsAppSummaryText = (): string => {
    const [y, m, d] = currentDate.split('-');
    const dateBR = `${d}/${m}/${y}`;

    // Status Setor: Recebimento
    const rec = sectorCards[0];
    const recText = rec && rec.producaoTotal > 0
      ? `${rec.producaoTotal.toLocaleString('pt-BR')} sc${rec.detalhes && rec.detalhes !== 'SEM MOVIMENTAÇÕES NO DIA' ? ` (${rec.detalhes})` : ''}`
      : 'Sem movimentações';

    // Rebenefício: Produção e Repasse
    const rebenProd = sectorCards[1];
    const rebenRepasse = sectorCards[2];
    const rebenProdText = rebenProd && rebenProd.producaoTotal > 0
      ? `${rebenProd.producaoTotal.toLocaleString('pt-BR')} sc (${rebenProd.qtddSacaHora} sc/h${rebenProd.statusText ? ` - ${rebenProd.statusText}` : ''})`
      : 'Sem movimentações';
    const rebenRepText = rebenRepasse && rebenRepasse.producaoTotal > 0
      ? `${rebenRepasse.producaoTotal.toLocaleString('pt-BR')} sc`
      : 'Sem movimentações';

    // Expedição: Pilha, Ensaque, Embarque
    const expPilha = sectorCards[4];
    const expEnsaque = sectorCards[5];
    const expEmbarque = sectorCards[6];
    const expTotal = (expPilha?.producaoTotal || 0) + (expEnsaque?.producaoTotal || 0) + (expEmbarque?.producaoTotal || 0);

    // Embalagem: Stickers/VDP, Coleta/Vácuo
    const embStickers = sectorCards[3];
    const embColeta = sectorCards[7];
    const embTotal = (embStickers?.producaoTotal || 0) + (embColeta?.producaoTotal || 0);

    let text = `*📊 BOLETIM DIÁRIO DE PRODUÇÃO - TALOS*\n`;
    text += `🗓 *Data:* ${dateBR}\n`;
    text += `📦 *Movimentação Total do Dia:* *${totalDia.toLocaleString('pt-BR')}* sc\n\n`;

    text += `*⚙️ STATUS POR SETOR:*\n`;
    text += `• 📥 *Recebimento:* ${recText}\n`;
    
    text += `• ☕ *Rebenefício:*\n`;
    text += `  - Produção: ${rebenProdText}\n`;
    text += `  - Repasse: ${rebenRepText}\n`;

    text += `• 🚚 *Expedição:*\n`;
    if (expTotal > 0) {
      if (expPilha && expPilha.producaoTotal > 0) text += `  - Pilha Simples: ${expPilha.producaoTotal.toLocaleString('pt-BR')} sc\n`;
      if (expEnsaque && expEnsaque.producaoTotal > 0) text += `  - Ensaque: ${expEnsaque.producaoTotal.toLocaleString('pt-BR')} sc\n`;
      if (expEmbarque && expEmbarque.producaoTotal > 0) {
        const clientesStr = expEmbarque.clientes && expEmbarque.clientes.length > 0 ? ` (Clientes: ${expEmbarque.clientes.join(', ')})` : '';
        text += `  - Embarque: ${expEmbarque.producaoTotal.toLocaleString('pt-BR')} sc${clientesStr}\n`;
      }
    } else {
      text += `  - Sem movimentações\n`;
    }

    text += `• 🏷️ *Embalagem:*\n`;
    if (embTotal > 0) {
      if (embStickers && embStickers.producaoTotal > 0) text += `  - Stickers / VDP: ${embStickers.producaoTotal.toLocaleString('pt-BR')} sc\n`;
      if (embColeta && embColeta.producaoTotal > 0) text += `  - Coleta / Vácuo: ${embColeta.producaoTotal.toLocaleString('pt-BR')} sc\n`;
    } else {
      text += `  - Sem movimentações\n`;
    }

    text += `\n*🤝 TERCEIROS E PARCEIROS:*\n`;
    if (terceirosData.volumeDia > 0) {
      const tercClientes = Array.from(new Set(terceirosData.diaEntries.map(e => `${e.cliente} (${e.atividade}: ${e.sacas.toLocaleString('pt-BR')} sc)`))).join(', ');
      text += `• Movimentação do Dia: *${terceirosData.volumeDia.toLocaleString('pt-BR')}* sc [${tercClientes}]\n`;
    } else {
      text += `• Movimentação do Dia: Sem movimentações\n`;
    }
    text += `• Volume do Mês: *${terceirosData.volumeMes.toLocaleString('pt-BR')}* sc\n`;
    text += `• Acumulado do Ano: *${terceirosData.volumeAno.toLocaleString('pt-BR')}* sc\n\n`;

    text += `📅 *Produtividade Mensal:* *${totalMes.toLocaleString('pt-BR')}* sacas acumuladas no mês.\n\n`;
    text += `_TALOS CMMS • Operações & Armazém_`;

    return text;
  };

  // Estados de feedback e modal
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);

  // Copiar para WhatsApp
  const handleCopyWhatsApp = async () => {
    const text = generateWhatsAppSummaryText();
    try {
      if (navigator.clipboard) await navigator.clipboard.writeText(text);
      setCopiedWhatsApp(true);
      setTimeout(() => setCopiedWhatsApp(false), 2500);
      addNotification?.('Resumo do Boletim para WhatsApp copiado com sucesso!', 'success');
    } catch {
      addNotification?.('Não foi possível copiar automaticamente para a área de transferência.', 'error');
    }
  };

  // Compartilhar diretamente no WhatsApp Web/App
  const handleShareWhatsApp = () => {
    const text = generateWhatsAppSummaryText();
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
    addNotification?.('Abrindo WhatsApp com o boletim diário...', 'info');
  };

  // Exportar Relatório Oficial em PDF
  const handleExportPdf = () => {
    const data = prepareBoletimDiarioData(entries, currentDate, selectedTerceiro === 'TODOS' ? undefined : selectedTerceiro);
    exportBoletimDiarioPDF(data);
    addNotification?.(`Boletim Diário de Produção (${currentDate.split('-').reverse().join('/')}) exportado com sucesso!`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Top Filter and Actions Header Card */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <FileText size={22} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                Boletim Diário de Produção & Relatórios
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Visualização oficial das atividades do dia, pódios semanais, rebenefício e terceiros com exportação em PDF e WhatsApp.
              </p>
            </div>
          </div>

          {/* Action Buttons: WhatsApp e Exportar PDF */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Bloco WhatsApp (Resumo Formatado) */}
            <div className="flex items-center rounded-xl bg-[#25D366]/10 dark:bg-[#25D366]/20 border border-[#25D366]/30 p-1 gap-1">
              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                title="Abrir no WhatsApp Web/App pronto para envio"
              >
                <Share2 size={13} />
                <span>WhatsApp</span>
              </button>
              <button
                type="button"
                onClick={handleCopyWhatsApp}
                className="p-1.5 rounded-lg hover:bg-[#25D366]/20 text-[#128C7E] dark:text-[#25D366] text-xs font-bold transition cursor-pointer"
                title="Copiar texto formatado do resumo para WhatsApp"
              >
                {copiedWhatsApp ? <Check size={14} className="text-emerald-600 dark:text-emerald-400" /> : <Copy size={14} />}
              </button>
              <button
                type="button"
                onClick={() => setIsPreviewModalOpen(true)}
                className="p-1.5 rounded-lg hover:bg-[#25D366]/20 text-[#128C7E] dark:text-[#25D366] text-xs font-bold transition cursor-pointer"
                title="Ver prévia do texto do WhatsApp"
              >
                <FileText size={14} />
              </button>
            </div>

            {/* Seletor de Terceiro para o Relatório Diário e PDF */}
            <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 rounded-xl px-2.5 py-1.5 border border-slate-300 dark:border-slate-700">
              <Users size={13} className="text-purple-500 shrink-0" />
              <select
                value={selectedTerceiro}
                onChange={e => setSelectedTerceiro(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-800 dark:text-slate-200 outline-none cursor-pointer max-w-[130px] sm:max-w-[170px] truncate"
                title="Filtrar terceiro para o relatório em PDF e detalhamento"
              >
                <option value="TODOS" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                  Todos os Terceiros
                </option>
                {uniqueTerceiros.map(t => (
                  <option key={t} value={t} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
                    {t}
                  </option>
                ))}
              </select>
            </div>

            {/* Botão Exportar Relatório em PDF */}
            <button
              type="button"
              onClick={handleExportPdf}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-xs font-black uppercase tracking-wider shadow-sm transition-all flex items-center gap-1.5 cursor-pointer border border-blue-500"
              title="Gerar e baixar o Boletim Diário em PDF oficial"
            >
              <Download size={14} />
              <span>Exportar Relatório (PDF)</span>
            </button>
          </div>
        </div>

        {/* Date Selector Row */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Calendar size={14} className="text-emerald-500" />
              Data de Referência:
            </span>

            {/* Stepper com Botões Anterior, Input e Próximo */}
            <div className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-300 dark:border-slate-700">
              <button
                type="button"
                onClick={handlePrevDay}
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                title="Dia Anterior"
              >
                <ChevronLeft size={14} />
              </button>
              <input
                type="date"
                value={currentDate}
                onChange={e => setCurrentDate(e.target.value)}
                className="bg-transparent text-xs font-black text-slate-900 dark:text-emerald-300 font-mono px-2 py-0.5 border-none outline-none cursor-pointer [color-scheme:dark]"
              />
              <button
                type="button"
                onClick={handleNextDay}
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                title="Próximo Dia"
              >
                <ChevronRight size={14} />
              </button>
            </div>

            <button
              type="button"
              onClick={handleToday}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
            >
              Hoje
            </button>
          </div>

          {/* Quick Metrics Badges */}
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-bold">
              Dia: {totalDia.toLocaleString('pt-BR')} sc
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 font-bold">
              Mês: {totalMes.toLocaleString('pt-BR')} sc
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 font-bold">
              Terc. Ano: {terceirosData.volumeAno.toLocaleString('pt-BR')} sc
            </span>
          </div>
        </div>
      </div>

      {/* RESUMO GERAL DE MOVIMENTAÇÃO (CAPRICÓRNIO vs TERCEIROS: DIA, MÊS E ANO) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              <Scale size={18} className="text-emerald-500" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                Resumo Geral de Movimentação (Capricórnio vs Terceiros)
              </h4>
              <span className="text-[10px] text-slate-400">
                Comparativo de volume no Dia ({currentDate.split('-').reverse().join('/')}), Mês ({currentMonth.split('-').reverse().join('/')}) e Ano ({currentYear})
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 font-mono text-xs">
            <span className="text-[11px] font-bold text-slate-500 uppercase">Total Dia:</span>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 font-black">
              {volumeResumoGeral.total.dia.toLocaleString('pt-BR')} sc
            </span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-bold uppercase text-[10px]">
              <tr>
                <th className="py-2.5 px-3">Segmento Operacional</th>
                <th className="py-2.5 px-3 text-center">Volume Dia</th>
                <th className="py-2.5 px-3 text-center">% Share Dia</th>
                <th className="py-2.5 px-3 text-center">Volume Mês</th>
                <th className="py-2.5 px-3 text-center">Acumulado Ano</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                <td className="py-2.5 px-3 font-bold text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
                  <Building2 size={14} /> Empresa Capricornio (Operação Própria)
                </td>
                <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-900 dark:text-slate-100">
                  {volumeResumoGeral.capricornio.dia.toLocaleString('pt-BR')} sc
                </td>
                <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                  {volumeResumoGeral.capricornio.shareDia}%
                </td>
                <td className="py-2.5 px-3 text-center font-mono font-bold text-sky-600 dark:text-sky-400">
                  {volumeResumoGeral.capricornio.mes.toLocaleString('pt-BR')} sc
                </td>
                <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-900 dark:text-slate-100">
                  {volumeResumoGeral.capricornio.ano.toLocaleString('pt-BR')} sc
                </td>
              </tr>
              <tr className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                <td className="py-2.5 px-3 font-bold text-purple-600 dark:text-purple-400 flex items-center gap-1.5">
                  <Users size={14} /> Terceiros e Parceiros (Prestação de Serviços)
                </td>
                <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-900 dark:text-slate-100">
                  {volumeResumoGeral.terceiros.dia.toLocaleString('pt-BR')} sc
                </td>
                <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                  {volumeResumoGeral.terceiros.shareDia}%
                </td>
                <td className="py-2.5 px-3 text-center font-mono font-bold text-purple-600 dark:text-purple-400">
                  {volumeResumoGeral.terceiros.mes.toLocaleString('pt-BR')} sc
                </td>
                <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-900 dark:text-slate-100">
                  {volumeResumoGeral.terceiros.ano.toLocaleString('pt-BR')} sc
                </td>
              </tr>
            </tbody>
            <tfoot className="bg-slate-100 dark:bg-slate-800 font-bold border-t border-slate-200 dark:border-slate-700">
              <tr>
                <td className="py-2.5 px-3 text-slate-900 dark:text-slate-100 font-black uppercase text-[11px]">
                  TOTAL GERAL CONSOLIDADO
                </td>
                <td className="py-2.5 px-3 text-center font-mono font-black text-emerald-600 dark:text-emerald-400 text-sm">
                  {volumeResumoGeral.total.dia.toLocaleString('pt-BR')} sc
                </td>
                <td className="py-2.5 px-3 text-center font-mono text-slate-600 dark:text-slate-400">
                  100.0%
                </td>
                <td className="py-2.5 px-3 text-center font-mono font-black text-slate-900 dark:text-slate-100 text-sm">
                  {volumeResumoGeral.total.mes.toLocaleString('pt-BR')} sc
                </td>
                <td className="py-2.5 px-3 text-center font-mono font-black text-slate-900 dark:text-slate-100 text-sm">
                  {volumeResumoGeral.total.ano.toLocaleString('pt-BR')} sc
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* SEÇÃO 1: OS 8 CARDS DE ATIVIDADES OPERACIONAIS DO DIA */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-black uppercase text-slate-700 dark:text-slate-300 tracking-wider flex items-center gap-2">
            <Layers size={14} className="text-emerald-500" />
            Atividades Operacionais do Dia ({currentDate.split('-').reverse().join('/')})
          </h4>
          <span className="text-[11px] text-slate-400 font-medium">
            {sectorCards.filter(c => c.producaoTotal > 0).length} de 8 atividades com movimentação registrada
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {sectorCards.map((card, idx) => {
            const hasVol = card.producaoTotal > 0;
            return (
              <div 
                key={idx}
                className={`p-3.5 rounded-2xl border transition-all ${
                  hasVol
                    ? 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-800 shadow-xs'
                    : 'bg-slate-50/60 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800/60 opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                      {card.icon}
                    </div>
                    <div>
                      <h5 className="text-[11px] font-black text-slate-900 dark:text-slate-100 leading-tight">
                        {card.title}
                      </h5>
                      <span className="text-[9px] text-slate-400 font-medium uppercase tracking-wide">
                        {card.category}
                      </span>
                    </div>
                  </div>
                  <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md ${
                    hasVol 
                      ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-800' 
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                  }`}>
                    {hasVol ? `${card.producaoTotal.toLocaleString('pt-BR')} sc` : '0 sc'}
                  </span>
                </div>

                <div className="pt-2 grid grid-cols-3 gap-1.5 text-center font-mono">
                  <div className="p-1 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <span className="text-[8px] uppercase text-slate-400 block">Ritmo</span>
                    <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200">
                      {card.qtddSacaHora} <span className="text-[8px] font-normal text-slate-400">sc/h</span>
                    </span>
                  </div>
                  <div className="p-1 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <span className="text-[8px] uppercase text-slate-400 block">Produtivo</span>
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      {card.horasComProd}
                    </span>
                  </div>
                  <div className="p-1 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <span className="text-[8px] uppercase text-slate-400 block">Parada</span>
                    <span className="text-[11px] font-bold text-amber-500 dark:text-amber-400">
                      {card.horasSemProd}
                    </span>
                  </div>
                </div>

                <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px]">
                  <span className="text-slate-400">
                    {card.colaboradores} colab.
                  </span>
                  <span className={`font-semibold truncate max-w-[130px] ${
                    hasVol ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                  }`}>
                    {card.statusText}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SEÇÃO 2: PÓDIOS DO DIA E DA SEMANA + REBENEFÍCIO */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Pódio do Dia */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
                <Award size={18} />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                  Pódio do Dia
                </h4>
                <span className="text-[10px] text-slate-400">Ranking por volume movimentado</span>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-500">
              {totalDia.toLocaleString('pt-BR')} sc
            </span>
          </div>

          <div className="space-y-2">
            {podiumDia.length > 0 ? (
              podiumDia.map((item, idx) => {
                const pct = totalDia > 0 ? Math.round((item.volume / totalDia) * 100) : 0;
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
                        <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${
                          idx === 0 ? 'bg-amber-400 text-amber-950' : idx === 1 ? 'bg-slate-300 text-slate-900' : idx === 2 ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                        }`}>
                          {idx + 1}
                        </span>
                        <span className="truncate max-w-[170px]">{item.name}</span>
                      </div>
                      <span className="font-mono font-black text-slate-900 dark:text-slate-100">
                        {item.volume.toLocaleString('pt-BR')} <span className="text-[10px] font-normal text-slate-400">sc ({pct}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div 
                        className={`h-full rounded-full ${idx === 0 ? 'bg-amber-500' : idx === 1 ? 'bg-sky-500' : 'bg-emerald-500'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-6 text-center text-xs text-slate-400">
                Sem movimentações de sacas no dia selecionado.
              </div>
            )}
          </div>
        </div>

        {/* Pódio da Semana (Domingo a Sábado) */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-sky-500/10 text-sky-500 border border-sky-500/20">
                <Calendar size={18} />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                  Pódio da Semana
                </h4>
                <span className="text-[10px] text-slate-400">{semanaPeriodoStr}</span>
              </div>
            </div>
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950 text-sky-600 dark:text-sky-400 border border-sky-200 dark:border-sky-800">
              Dom a Sáb
            </span>
          </div>

          <div className="space-y-2">
            {podiumSemana.length > 0 ? (
              podiumSemana.map((item, idx) => {
                const totalSemana = podiumSemana.reduce((acc, curr) => acc + curr.volume, 0);
                const pct = totalSemana > 0 ? Math.round((item.volume / totalSemana) * 100) : 0;
                return (
                  <div key={idx} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200">
                        <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center text-[10px] font-black">
                          {idx + 1}
                        </span>
                        <span className="truncate max-w-[170px]">{item.name}</span>
                      </div>
                      <span className="font-mono font-black text-slate-900 dark:text-slate-100">
                        {item.volume.toLocaleString('pt-BR')} <span className="text-[10px] font-normal text-slate-400">sc</span>
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full rounded-full bg-sky-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="py-6 text-center text-xs text-slate-400">
                Sem movimentações na semana correspondente.
              </div>
            )}
          </div>
        </div>

        {/* Rebenefício: Produção vs Repasse */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
                <Coffee size={18} />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                  Rebenefício: Produção vs Repasse
                </h4>
                <span className="text-[10px] text-slate-400">Eficiência e taxa de retrabalho</span>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-amber-500">
              {(rebeneficioInfo.producao + rebeneficioInfo.repasse).toLocaleString('pt-BR')} sc
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
              <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 uppercase block">
                Produção Efetiva
              </span>
              <span className="text-lg font-black font-mono text-amber-600 dark:text-amber-400 block mt-0.5">
                {rebeneficioInfo.producao.toLocaleString('pt-BR')} <span className="text-[10px] font-normal text-slate-400">sc</span>
              </span>
              <span className="text-[10px] text-slate-500">
                Meta: {rebeneficioInfo.metaDiaria.toLocaleString('pt-BR')} sc
              </span>
            </div>

            <div className="p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60">
              <span className="text-[10px] font-bold text-rose-700 dark:text-rose-300 uppercase block">
                Repasse (Retrabalho)
              </span>
              <span className="text-lg font-black font-mono text-rose-600 dark:text-rose-400 block mt-0.5">
                {rebeneficioInfo.repasse.toLocaleString('pt-BR')} <span className="text-[10px] font-normal text-slate-400">sc</span>
              </span>
              <span className="text-[10px] text-slate-500">
                Taxa: {rebeneficioInfo.taxaRetrabalho}% do volume
              </span>
            </div>
          </div>

          {/* Barra de Proporção Visual */}
          <div className="pt-2 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-amber-600 dark:text-amber-400">
                Produção: {100 - rebeneficioInfo.taxaRetrabalho}%
              </span>
              <span className="text-rose-600 dark:text-rose-400">
                Repasse: {rebeneficioInfo.taxaRetrabalho}%
              </span>
            </div>
            <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
              <div 
                className="h-full bg-amber-500 transition-all"
                style={{ width: `${100 - rebeneficioInfo.taxaRetrabalho}%` }}
              />
              <div 
                className="h-full bg-rose-500 transition-all"
                style={{ width: `${rebeneficioInfo.taxaRetrabalho}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* SEÇÃO 3: TERCEIROS E PARCEIROS (DIA, MÊS E ACUMULADO DO ANO POR CLIENTE) */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-800/60 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-purple-100 dark:border-purple-900/50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
              <Users size={20} />
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                Prestação de Serviços a Terceiros e Parceiros
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Movimentação do dia filtrado, volume mensal e acumulado anual consolidado por cliente parceiro.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800 font-bold">
              Dia: {terceirosData.volumeDia.toLocaleString('pt-BR')} sc
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950 text-sky-600 dark:text-sky-400 border border-sky-200 dark:border-sky-800 font-bold">
              Mês: {terceirosData.volumeMes.toLocaleString('pt-BR')} sc
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 font-bold">
              Ano: {terceirosData.volumeAno.toLocaleString('pt-BR')} sc
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Sub-bloco 1: Movimentação de Terceiros do Dia */}
          <div className="space-y-2">
            <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center justify-between">
              <span>Movimentação do Dia ({currentDate.split('-').reverse().join('/')})</span>
              <span className="text-[10px] text-purple-600 dark:text-purple-400 font-mono">
                {terceirosData.diaEntries.length} lançamento(s)
              </span>
            </h5>

            {terceirosData.diaEntries.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="py-2 px-3">Cliente Parceiro</th>
                      <th className="py-2 px-3">Atividade</th>
                      <th className="py-2 px-3 text-right">Volume</th>
                      <th className="py-2 px-3">Guia / Lote</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {terceirosData.diaEntries.map((e, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="py-2 px-3 font-bold text-slate-900 dark:text-slate-100">
                          {e.cliente}
                        </td>
                        <td className="py-2 px-3 text-slate-700 dark:text-slate-300">
                          {e.atividade}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-black text-purple-600 dark:text-purple-400">
                          {e.sacas.toLocaleString('pt-BR')} sc
                        </td>
                        <td className="py-2 px-3 text-slate-400 font-mono text-[11px]">
                          {e.guia}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-center space-y-1">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-400 block">
                  Sem movimentações de terceiros no dia
                </span>
                <span className="text-[10px] text-slate-400">
                  Todas as movimentações deste dia foram de operação 100% própria.
                </span>
              </div>
            )}
          </div>

          {/* Sub-bloco 2: Detalhamento Individual dos Terceiros (Dia, Mês e Ano) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Users size={14} className="text-purple-500" />
                <span>Detalhamento Individual por Terceiro</span>
              </h5>
              <div className="flex items-center gap-1.5">
                <select
                  value={selectedTerceiro}
                  onChange={e => setSelectedTerceiro(e.target.value)}
                  className="bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[11px] font-bold text-slate-800 dark:text-slate-200 rounded-lg px-2 py-1 outline-none cursor-pointer max-w-[150px] truncate"
                  title="Filtrar terceiro"
                >
                  <option value="TODOS">Todos os Terceiros</option>
                  {uniqueTerceiros.map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
                <span className="text-[10px] text-slate-400 font-mono">
                  {detalhamentoTerceirosList.length} parceiro(s)
                </span>
              </div>
            </div>

            {detalhamentoTerceirosList.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 max-h-[260px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 font-bold uppercase text-[10px] sticky top-0">
                    <tr>
                      <th className="py-2 px-3">Cliente / Terceiro</th>
                      <th className="py-2 px-2 text-right">No Dia</th>
                      <th className="py-2 px-2 text-right">No Mês</th>
                      <th className="py-2 px-2 text-right">No Ano</th>
                      <th className="py-2 px-2 text-center">% Part.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {detalhamentoTerceirosList.map((c, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="py-2 px-3 font-bold text-slate-900 dark:text-slate-100">
                          {c.cliente}
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-bold text-purple-600 dark:text-purple-400">
                          {c.volumeDia > 0 ? `${c.volumeDia.toLocaleString('pt-BR')} sc` : '—'}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-slate-700 dark:text-slate-300">
                          {c.volumeMes > 0 ? `${c.volumeMes.toLocaleString('pt-BR')} sc` : '—'}
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-black text-slate-900 dark:text-slate-100">
                          {c.volumeAno > 0 ? `${c.volumeAno.toLocaleString('pt-BR')} sc` : '—'}
                        </td>
                        <td className="py-2 px-2 text-center font-mono text-slate-500">
                          {c.participacaoAno > 0 ? `${c.participacaoAno}%` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-100 dark:bg-slate-800 font-bold border-t border-slate-200 dark:border-slate-700 sticky bottom-0">
                    <tr>
                      <td className="py-2 px-3 text-slate-900 dark:text-slate-100 font-black uppercase text-[10px]">
                        {selectedTerceiro !== 'TODOS' ? `Total Terceiro (${selectedTerceiro})` : 'Total Terceiros'}
                      </td>
                      <td className="py-2 px-2 text-right font-mono font-bold text-purple-600 dark:text-purple-400">
                        {detalhamentoTerceirosList.reduce((acc, curr) => acc + curr.volumeDia, 0).toLocaleString('pt-BR')} sc
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-slate-700 dark:text-slate-300">
                        {detalhamentoTerceirosList.reduce((acc, curr) => acc + curr.volumeMes, 0).toLocaleString('pt-BR')} sc
                      </td>
                      <td className="py-2 px-2 text-right font-mono font-black text-slate-900 dark:text-slate-100">
                        {detalhamentoTerceirosList.reduce((acc, curr) => acc + curr.volumeAno, 0).toLocaleString('pt-BR')} sc
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-slate-600 dark:text-slate-400">
                        {selectedTerceiro === 'TODOS' ? '100.0%' : `${detalhamentoTerceirosList.reduce((acc, curr) => acc + curr.participacaoAno, 0).toFixed(1)}%`}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-center text-xs text-slate-400">
                Nenhum lançamento de terceiros registrado no período com o filtro selecionado.
              </div>
            )}
          </div>
        </div>

        {/* Sub-bloco 3: Matriz Consolidada de Terceiros por Cliente e Atividade (Ano Vigente) */}
        <div className="pt-3 border-t border-purple-100 dark:border-purple-900/50 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Matriz de Prestação de Serviços por Cliente e Atividade ({currentYear})
              </h5>
              <span className="text-[10px] text-slate-400">
                Distribuição detalhada das sacas movimentadas por atividade para cada parceiro terceiro
              </span>
            </div>
            <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800">
              {terceirosData.matrizClientesAno?.length || 0} parceiro(s) ativo(s)
            </span>
          </div>

          {(terceirosData.matrizClientesAno && terceirosData.matrizClientesAno.length > 0) ? (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs">
                <thead className="bg-purple-900/90 text-white font-bold uppercase text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3">Cliente / Parceiro Terceiro</th>
                    <th className="py-2.5 px-2 text-center">Recebimento</th>
                    <th className="py-2.5 px-2 text-center">Rebenefício</th>
                    <th className="py-2.5 px-2 text-center">Pilha Simples</th>
                    <th className="py-2.5 px-2 text-center">Ensaque</th>
                    <th className="py-2.5 px-2 text-center">Embarque</th>
                    <th className="py-2.5 px-2 text-center">Embal./Outros</th>
                    <th className="py-2.5 px-3 text-center">Total Cliente</th>
                    <th className="py-2.5 px-2 text-center">% Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {terceirosData.matrizClientesAno.map((m, idx) => (
                    <tr key={idx} className="hover:bg-purple-50/40 dark:hover:bg-purple-950/20">
                      <td className="py-2 px-3 font-bold text-slate-900 dark:text-slate-100">
                        {m.cliente}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-slate-700 dark:text-slate-300">
                        {m.recebimento > 0 ? `${m.recebimento.toLocaleString('pt-BR')} sc` : '-'}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-slate-700 dark:text-slate-300">
                        {m.rebeneficio > 0 ? `${m.rebeneficio.toLocaleString('pt-BR')} sc` : '-'}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-slate-700 dark:text-slate-300">
                        {m.pilhaSimples > 0 ? `${m.pilhaSimples.toLocaleString('pt-BR')} sc` : '-'}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-slate-700 dark:text-slate-300">
                        {m.ensaque > 0 ? `${m.ensaque.toLocaleString('pt-BR')} sc` : '-'}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-slate-700 dark:text-slate-300">
                        {m.embarque > 0 ? `${m.embarque.toLocaleString('pt-BR')} sc` : '-'}
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-slate-700 dark:text-slate-300">
                        {m.outros > 0 ? `${m.outros.toLocaleString('pt-BR')} sc` : '-'}
                      </td>
                      <td className="py-2 px-3 text-center font-mono font-black text-purple-600 dark:text-purple-400">
                        {m.total.toLocaleString('pt-BR')} sc
                      </td>
                      <td className="py-2 px-2 text-center font-mono text-slate-500">
                        {m.participacao}%
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-900 text-white font-bold border-t border-slate-700">
                  <tr>
                    <td className="py-2.5 px-3 text-purple-300 font-black uppercase text-[11px]">
                      TOTAL GERAL DE TERCEIROS (TODOS OS CLIENTES)
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-xs text-white">
                      {(terceirosData.totaisAtividadesAno?.recebimento || 0) > 0 ? `${terceirosData.totaisAtividadesAno?.recebimento.toLocaleString('pt-BR')} sc` : '-'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-xs text-white">
                      {(terceirosData.totaisAtividadesAno?.rebeneficio || 0) > 0 ? `${terceirosData.totaisAtividadesAno?.rebeneficio.toLocaleString('pt-BR')} sc` : '-'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-xs text-white">
                      {(terceirosData.totaisAtividadesAno?.pilhaSimples || 0) > 0 ? `${terceirosData.totaisAtividadesAno?.pilhaSimples.toLocaleString('pt-BR')} sc` : '-'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-xs text-white">
                      {(terceirosData.totaisAtividadesAno?.ensaque || 0) > 0 ? `${terceirosData.totaisAtividadesAno?.ensaque.toLocaleString('pt-BR')} sc` : '-'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-xs text-white">
                      {(terceirosData.totaisAtividadesAno?.embarque || 0) > 0 ? `${terceirosData.totaisAtividadesAno?.embarque.toLocaleString('pt-BR')} sc` : '-'}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-xs text-white">
                      {(terceirosData.totaisAtividadesAno?.outros || 0) > 0 ? `${terceirosData.totaisAtividadesAno?.outros.toLocaleString('pt-BR')} sc` : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono font-black text-purple-300 text-sm">
                      {(terceirosData.totaisAtividadesAno?.totalGeral || 0).toLocaleString('pt-BR')} sc
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-xs text-purple-300">
                      100.0%
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-center text-xs text-slate-400">
              Nenhuma movimentação de parceiros terceiros registrada no ano de {currentYear}.
            </div>
          )}
        </div>
      </div>

      {/* Modal de Pré-visualização Flutuante do WhatsApp */}
      {isPreviewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            {/* Modal Header */}
            <div className="px-6 py-4 flex items-center justify-between border-b bg-[#25D366]/10 border-[#25D366]/20">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl text-white bg-[#25D366]">
                  <FileText size={18} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                    Pré-visualização: Resumo Formatado para WhatsApp
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Texto oficial com status por setor, pódios, terceiros e produtividade mensal.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsPreviewModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                title="Fechar"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto flex-1 bg-slate-950">
              <pre className="font-mono text-xs leading-relaxed whitespace-pre-wrap select-all text-emerald-300">
                {generateWhatsAppSummaryText()}
              </pre>
            </div>

            {/* Modal Footer Actions */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-slate-400 font-medium">
                Pronto para copiar e colar diretamente no grupo ou chat.
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyWhatsApp}
                  className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedWhatsApp ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                  <span>{copiedWhatsApp ? 'Copiado!' : 'Copiar Texto'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleShareWhatsApp();
                    setIsPreviewModalOpen(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Share2 size={14} />
                  <span>Abrir no WhatsApp</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
