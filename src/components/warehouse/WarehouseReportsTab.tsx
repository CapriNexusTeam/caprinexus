import React, { useState, useMemo } from 'react';
import { ProductionEntry } from '../../types';
import { getWeeklyMatrixFromEntries, timeToHours } from '../../services/warehouseData';
import { exportProductionEntriesPDF } from '../../services/pdfExportService';
import { 
  FileText, 
  Calendar, 
  Download, 
  Copy, 
  Check, 
  Filter, 
  TrendingUp, 
  Clock, 
  Layers, 
  Share2,
  Building2,
  TableProperties,
  X,
  Users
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
  // Tipo de Relatório: 'daily' (Boletim Diário) | 'weekly' (Boletim Semanal)
  const [reportType, setReportType] = useState<'daily' | 'weekly'>('daily');

  // Intervalo de Datas (Filtro de Período)
  const [startDate, setStartDate] = useState<string>(() => {
    // Início da semana ou data selecionada
    if (selectedDate) return selectedDate;
    const now = new Date();
    return now.toISOString().slice(0, 10);
  });
  const [endDate, setEndDate] = useState<string>(() => {
    if (selectedDate) return selectedDate;
    const now = new Date();
    return now.toISOString().slice(0, 10);
  });

  const [sectorFilter, setSectorFilter] = useState<string>('ALL');
  const [operacaoFilter, setOperacaoFilter] = useState<'ALL' | 'PROPRIA' | 'TERCEIRO'>('ALL');
  const [copiedText, setCopiedText] = useState(false);

  // Atalhos Rápidos de Período
  const setQuickPeriod = (mode: 'today' | 'week' | 'fortnight' | 'month') => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);

    if (mode === 'today') {
      setStartDate(todayStr);
      setEndDate(todayStr);
      setReportType('daily');
    } else if (mode === 'week') {
      const day = now.getDay(); // 0 is Sun, 1 is Mon
      const diffToMonday = day === 0 ? -6 : 1 - day;
      const monday = new Date(now);
      monday.setDate(now.getDate() + diffToMonday);
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      setStartDate(monday.toISOString().slice(0, 10));
      setEndDate(sunday.toISOString().slice(0, 10));
      setReportType('weekly');
    } else if (mode === 'fortnight') {
      const past15 = new Date(now);
      past15.setDate(now.getDate() - 14);
      setStartDate(past15.toISOString().slice(0, 10));
      setEndDate(todayStr);
    } else if (mode === 'month') {
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const lastDay = new Date(y, now.getMonth() + 1, 0).getDate();
      setStartDate(`${y}-${m}-01`);
      setEndDate(`${y}-${m}-${String(lastDay).padStart(2, '0')}`);
    }
  };

  // Filtra lançamentos dentro do período e critérios selecionados
  const filteredEntries = useMemo(() => {
    return entries.filter(e => {
      if (startDate && e.data < startDate) return false;
      if (endDate && e.data > endDate) return false;
      if (sectorFilter !== 'ALL' && e.setor !== sectorFilter) return false;
      if (operacaoFilter !== 'ALL') {
        const op = e.tipoOperacao || 'PROPRIA';
        if (op !== operacaoFilter) return false;
      }
      return true;
    });
  }, [entries, startDate, endDate, sectorFilter, operacaoFilter]);

  // Métricas Consolidadas do Período
  const metrics = useMemo(() => {
    const totalSacas = filteredEntries.reduce((acc, curr) => acc + (curr.qtddSacas || 0), 0);
    const sacasProprias = filteredEntries
      .filter(e => (e.tipoOperacao || 'PROPRIA') === 'PROPRIA')
      .reduce((acc, curr) => acc + (curr.qtddSacas || 0), 0);
    const sacasTerceiros = filteredEntries
      .filter(e => e.tipoOperacao === 'TERCEIRO')
      .reduce((acc, curr) => acc + (curr.qtddSacas || 0), 0);

    const totalHorasProd = filteredEntries.reduce((acc, curr) => acc + timeToHours(curr.horasProducao || '00:00'), 0);
    const totalHorasSemProd = filteredEntries.reduce((acc, curr) => acc + timeToHours(curr.horasSemProducao || '00:00'), 0);
    const totalHoras = totalHorasProd + totalHorasSemProd;

    const produtividadeMedia = totalHorasProd > 0 ? Math.round(totalSacas / totalHorasProd) : 0;
    const taxaUtilizacao = totalHoras > 0 ? Math.round((totalHorasProd / totalHoras) * 100) : 0;

    return {
      totalSacas,
      sacasProprias,
      sacasTerceiros,
      totalHorasProd,
      totalHorasSemProd,
      produtividadeMedia,
      taxaUtilizacao,
      count: filteredEntries.length,
    };
  }, [filteredEntries]);

  // Agrupamento Setorial para Boletim Diário
  const sectorSummary = useMemo(() => {
    const sectorsMap = [
      { setor: 'RECEBIMENTO', atividade: 'Recebimento', match: ['RECEBIMENTO'] },
      { setor: 'REBENEFÍCIO', atividade: 'Rebenefício (Produção)', match: ['REBENEFÍCIO (PRODUÇÃO)'] },
      { setor: 'REBENEFÍCIO', atividade: 'Rebenefício (Repasse)', match: ['REBENEFÍCIO (REPASSE)'] },
      { setor: 'EXPEDIÇÃO', atividade: 'Pilha Simples (Liga)', match: ['PILHA SIMPLES (LIGA)'] },
      { setor: 'EXPEDIÇÃO', atividade: 'Ensaque', match: ['ENSAQUE'] },
      { setor: 'EXPEDIÇÃO', atividade: 'Embarque', match: ['EMBARQUE'] },
      { setor: 'EMBALAGEM', atividade: 'Aplicação de Stickers / VDP', match: ['APLICAÇÃO DE VDP', 'APLICAÇÃO DE STICKERS'] },
      { setor: 'EMBALAGEM', atividade: 'Coleta / Vácuo', match: ['COLETA', 'VÁCUO'] },
    ];

    return sectorsMap.map(s => {
      const matched = filteredEntries.filter(e => s.match.some(m => (e.atividade || '').toUpperCase().includes(m.toUpperCase())));
      const producao = matched.reduce((acc, curr) => acc + (curr.qtddSacas || 0), 0);
      const horasProd = matched.reduce((acc, curr) => acc + timeToHours(curr.horasProducao || '00:00'), 0);
      const horasSem = matched.reduce((acc, curr) => acc + timeToHours(curr.horasSemProducao || '00:00'), 0);
      const totalH = horasProd + horasSem;
      const sacasHora = horasProd > 0 ? Math.round(producao / horasProd) : 0;
      const utilizacao = totalH > 0 ? Math.round((horasProd / totalH) * 100) : 0;
      const detalhes = matched.map(m => m.detalhes).filter(Boolean).join(' | ') || (producao > 0 ? 'Concluído' : 'SEM MOVIMENTAÇÕES NO DIA');

      return {
        setor: s.setor,
        atividade: s.atividade,
        producao,
        horasProd,
        horasSem,
        sacasHora,
        utilizacao,
        detalhes,
        registros: matched.length,
      };
    });
  }, [filteredEntries]);

  // Segregação Oficial Solicitada pela Gestão: CAPRICORNIO vs TERCEIROS (Volumes do dia, Volumes do mês, Acumulado ano)
  const volumesSegregadosPeriodos = useMemo(() => {
    const refDate = startDate || selectedDate || new Date().toISOString().slice(0, 10);
    const refMonth = refDate.slice(0, 7);
    const refYear = refDate.slice(0, 4);

    // Entradas do Dia (ou do período selecionado de startDate a endDate)
    const isSingleDay = startDate === endDate;
    const entriesDia = isSingleDay
      ? entries.filter(e => e.data === startDate)
      : entries.filter(e => e.data && e.data >= startDate && e.data <= endDate);

    // Entradas do Mês de Referência
    const entriesMes = entries.filter(e => e.data && e.data.startsWith(refMonth));

    // Extrator de quantidade de sacas sempre como número inteiro seguro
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

    // Entradas do Ano de Referência
    const entriesAno = entries.filter(e => e.data && e.data.startsWith(refYear));

    // CAPRICORNIO (Produção Própria)
    const capDia = Math.round(entriesDia.filter(e => (e.tipoOperacao || 'PROPRIA') !== 'TERCEIRO').reduce((acc, c) => acc + getCleanSacas(c), 0));
    const capMes = Math.round(entriesMes.filter(e => (e.tipoOperacao || 'PROPRIA') !== 'TERCEIRO').reduce((acc, c) => acc + getCleanSacas(c), 0));
    const capAno = Math.round(entriesAno.filter(e => (e.tipoOperacao || 'PROPRIA') !== 'TERCEIRO').reduce((acc, c) => acc + getCleanSacas(c), 0));

    // TERCEIROS (Prestação de Serviços)
    const tercDia = Math.round(entriesDia.filter(e => e.tipoOperacao === 'TERCEIRO').reduce((acc, c) => acc + getCleanSacas(c), 0));
    const tercMes = Math.round(entriesMes.filter(e => e.tipoOperacao === 'TERCEIRO').reduce((acc, c) => acc + getCleanSacas(c), 0));
    const tercAno = Math.round(entriesAno.filter(e => e.tipoOperacao === 'TERCEIRO').reduce((acc, c) => acc + getCleanSacas(c), 0));

    // TOTAL CONSOLIDADO
    const totalDia = Math.round(entriesDia.reduce((acc, c) => acc + getCleanSacas(c), 0));
    const totalMes = Math.round(entriesMes.reduce((acc, c) => acc + getCleanSacas(c), 0));
    const totalAno = Math.round(entriesAno.reduce((acc, c) => acc + getCleanSacas(c), 0));

    return {
      refDate,
      refMonth,
      refYear,
      isSingleDay,
      capricornio: { dia: capDia, mes: capMes, ano: capAno },
      terceiros: { dia: tercDia, mes: tercMes, ano: tercAno },
      consolidado: { dia: totalDia, mes: totalMes, ano: totalAno }
    };
  }, [entries, startDate, endDate, selectedDate]);

  // Dados para Boletim Semanal
  const weeklyMatrix = useMemo(() => {
    return getWeeklyMatrixFromEntries(entries, startDate || selectedDate);
  }, [entries, startDate, selectedDate]);

  // Exportar PDF
  const handleExportPdf = () => {
    if (filteredEntries.length === 0) {
      addNotification?.('Nenhum registro encontrado no período selecionado para exportar.', 'error');
      return;
    }
    exportProductionEntriesPDF(filteredEntries, `${startDate} a ${endDate}`);
    addNotification?.('Exportação para PDF gerada com sucesso!', 'success');
  };

  // Gerador de Texto: Versão Resumida para WhatsApp (Estrutura Exigida pela Gestão)
  const generateWhatsAppSummaryText = (): string => {
    const dateLabel = startDate === endDate 
      ? startDate.split('-').reverse().join('/') 
      : `${startDate.split('-').reverse().join('/')} a ${endDate.split('-').reverse().join('/')}`;
    
    const { capricornio, terceiros, consolidado } = volumesSegregadosPeriodos;

    let text = `*📊 BOLETIM OPERACIONAL RESUMIDO - TALOS*\n`;
    text += `🗓 *Período:* ${dateLabel}\n\n`;

    text += `*🏢 CAPRICORNIO*\n`;
    text += `• Volumes do dia: *${capricornio.dia.toLocaleString('pt-BR')}* sc\n`;
    text += `• Volumes do mês: *${capricornio.mes.toLocaleString('pt-BR')}* sc\n`;
    text += `• Acumulado ano: *${capricornio.ano.toLocaleString('pt-BR')}* sc\n\n`;

    text += `*🤝 TERCEIROS*\n`;
    text += `• Volumes do dia: *${terceiros.dia.toLocaleString('pt-BR')}* sc\n`;
    text += `• Volumes do mês: *${terceiros.mes.toLocaleString('pt-BR')}* sc\n`;
    text += `• Acumulado ano: *${terceiros.ano.toLocaleString('pt-BR')}* sc\n\n`;

    text += `*📦 TOTAL CONSOLIDADO*\n`;
    text += `• Volumes do dia: *${consolidado.dia.toLocaleString('pt-BR')}* sc\n`;
    text += `• Volumes do mês: *${consolidado.mes.toLocaleString('pt-BR')}* sc\n`;
    text += `• Acumulado ano: *${consolidado.ano.toLocaleString('pt-BR')}* sc\n\n`;

    text += `*⚙️ DESTAQUES POR ATIVIDADE:*\n`;
    const atividadesComProducao = sectorSummary.filter(s => s.producao > 0);
    if (atividadesComProducao.length > 0) {
      atividadesComProducao.forEach(s => {
        text += `• *${s.atividade}:* ${s.producao.toLocaleString('pt-BR')} sc${s.sacasHora > 0 ? ` _(${s.sacasHora} sc/h)_` : ''}\n`;
      });
    } else {
      text += `• _Sem movimentações de sacas no período selecionado_\n`;
    }

    text += `\n*⏱️ EFICIÊNCIA GERAL:*\n`;
    text += `• *Produtividade Média:* ${metrics.produtividadeMedia} sc/h\n`;
    text += `• *Taxa de Utilização:* ${metrics.taxaUtilizacao}%\n`;
    text += `• *Horas Produtivas:* ${metrics.totalHorasProd.toFixed(1)}h | *Paradas:* ${metrics.totalHorasSemProd.toFixed(1)}h\n\n`;
    text += `_TALOS CMMS • Operações & Armazém_`;

    return text;
  };

  // Gerador de Texto: Versão Completa para E-mail Corporativo (Estrutura Exigida pela Gestão)
  const generateEmailFullText = (): string => {
    const dateLabel = startDate === endDate 
      ? startDate.split('-').reverse().join('/') 
      : `${startDate.split('-').reverse().join('/')} a ${endDate.split('-').reverse().join('/')}`;
    
    const { capricornio, terceiros, consolidado, refYear } = volumesSegregadosPeriodos;

    let text = `RELATÓRIO OPERACIONAL COMPLETO - REGISTRO DE PRODUÇÃO\n`;
    text += `EMPRESA: CAPRICORNIO COFFEES • SISTEMA TALOS\n`;
    text += `PERÍODO: ${dateLabel}\n`;
    text += `TOTAL DE LANÇAMENTOS REGISTRADOS: ${metrics.count}\n`;
    text += `DATA DE EMISSÃO: ${new Date().toLocaleString('pt-BR')}\n\n`;

    text += `========================================================================\n`;
    text += `1. CONSOLIDAÇÃO DE VOLUMES: CAPRICORNIO vs TERCEIROS\n`;
    text += `========================================================================\n\n`;

    text += `CAPRICORNIO\n`;
    text += `• Volumes do dia: ${capricornio.dia.toLocaleString('pt-BR')} sacas\n`;
    text += `• Volumes do mês: ${capricornio.mes.toLocaleString('pt-BR')} sacas\n`;
    text += `• Acumulado ano: ${capricornio.ano.toLocaleString('pt-BR')} sacas (${refYear})\n\n`;

    text += `TERCEIROS\n`;
    text += `• Volumes do dia: ${terceiros.dia.toLocaleString('pt-BR')} sacas\n`;
    text += `• Volumes do mês: ${terceiros.mes.toLocaleString('pt-BR')} sacas\n`;
    text += `• Acumulado ano: ${terceiros.ano.toLocaleString('pt-BR')} sacas (${refYear})\n\n`;

    text += `TOTAL GERAL CONSOLIDADO\n`;
    text += `• Volumes do dia: ${consolidado.dia.toLocaleString('pt-BR')} sacas\n`;
    text += `• Volumes do mês: ${consolidado.mes.toLocaleString('pt-BR')} sacas\n`;
    text += `• Acumulado ano: ${consolidado.ano.toLocaleString('pt-BR')} sacas (${refYear})\n\n`;

    text += `• Total de Horas com Produção Efetiva: ${metrics.totalHorasProd.toFixed(2)} horas\n`;
    text += `• Total de Horas sem Produção (Ociosidade/Paradas): ${metrics.totalHorasSemProd.toFixed(2)} horas\n`;
    text += `• Ritmo Médio Operacional: ${metrics.produtividadeMedia} sacas/hora\n`;
    text += `• Taxa Geral de Utilização da Planta: ${metrics.taxaUtilizacao}%\n\n`;
    text += `• Total de Horas sem Produção (Ociosidade/Paradas): ${metrics.totalHorasSemProd.toFixed(2)} horas\n`;
    text += `• Ritmo Médio Operacional: ${metrics.produtividadeMedia} sacas/hora\n`;
    text += `• Taxa Geral de Utilização da Planta: ${metrics.taxaUtilizacao}%\n\n`;

    text += `========================================================================\n`;
    text += `2. DETALHAMENTO ANALÍTICO POR SETOR E ATIVIDADE\n`;
    text += `========================================================================\n`;
    sectorSummary.forEach((row, idx) => {
      text += `[${idx + 1}] Setor: ${row.setor} | Atividade: ${row.atividade}\n`;
      text += `    • Volume: ${row.producao.toLocaleString('pt-BR')} sacas\n`;
      text += `    • Tempo Produtivo: ${row.horasProd.toFixed(2)}h | Tempo Parado: ${row.horasSem.toFixed(2)}h\n`;
      text += `    • Ritmo: ${row.sacasHora} sacas/h | Taxa de Utilização: ${row.utilizacao}%\n`;
      if (row.detalhes && row.detalhes !== 'Concluído') {
        text += `    • Observações / Lotes: ${row.detalhes}\n`;
      }
      text += `\n`;
    });

    const paradas = filteredEntries.filter(e => e.motivoParada && e.motivoParada.trim());
    if (paradas.length > 0) {
      text += `========================================================================\n`;
      text += `3. OCORRÊNCIAS E MOTIVOS DE PARADA REGISTRADOS\n`;
      text += `========================================================================\n`;
      paradas.forEach(p => {
        text += `• ${p.data} - ${p.setor} (${p.atividade}): ${p.motivoParada} [${p.horasSemProducao}h paradas]\n`;
      });
      text += `\n`;
    }

    text += `========================================================================\n`;
    text += `Relatório analítico extraído da base oficial de dados do Sistema TALOS CMMS.\n`;

    return text;
  };

  // Estados de feedback de cópia e modal de prévia
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [previewModalType, setPreviewModalType] = useState<null | 'whatsapp' | 'email'>(null);

  // Compartilhar diretamente no WhatsApp via link oficial
  const handleShareWhatsApp = () => {
    const text = generateWhatsAppSummaryText();
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
    addNotification?.('Abrindo WhatsApp com boletim resumido...', 'info');
  };

  // Copiar versão Resumida (WhatsApp)
  const handleCopyWhatsApp = async () => {
    const text = generateWhatsAppSummaryText();
    try {
      if (navigator.clipboard) await navigator.clipboard.writeText(text);
      setCopiedWhatsApp(true);
      setTimeout(() => setCopiedWhatsApp(false), 2500);
      addNotification?.('Versão Resumida para WhatsApp copiada com sucesso!', 'success');
    } catch {
      addNotification?.('Não foi possível copiar o texto automaticamente.', 'error');
    }
  };

  // Copiar versão Completa (E-mail)
  const handleCopyEmail = async () => {
    const text = generateEmailFullText();
    try {
      if (navigator.clipboard) await navigator.clipboard.writeText(text);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2500);
      addNotification?.('Versão Completa para E-mail copiada com sucesso!', 'success');
    } catch {
      addNotification?.('Não foi possível copiar o texto automaticamente.', 'error');
    }
  };

  // Abrir cliente padrão de e-mail (mailto)
  const handleOpenEmailClient = () => {
    const text = generateEmailFullText();
    const dateLabel = startDate === endDate 
      ? startDate.split('-').reverse().join('/') 
      : `${startDate.split('-').reverse().join('/')} a ${endDate.split('-').reverse().join('/')}`;
    const subject = `Boletim Operacional de Produção - ${dateLabel} - TALOS`;
    window.location.href = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
  };

  return (
    <div className="space-y-6">
      {/* Top Filter and Mode Header Card */}
      <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <FileText size={22} />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                Relatórios e Boletins Operacionais
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Consolidação executiva de volume de sacas, produtividade e aproveitamento de turno.
              </p>
            </div>
          </div>

          {/* Action Buttons: WhatsApp Resumido, E-mail Completo e PDF */}
          <div className="flex flex-wrap items-center gap-2">
            
            {/* Bloco 1: WhatsApp (Versão Resumida) */}
            <div className="flex items-center rounded-xl bg-[#25D366]/10 dark:bg-[#25D366]/20 border border-[#25D366]/30 p-1 gap-1">
              <button
                type="button"
                onClick={handleShareWhatsApp}
                className="px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                title="Abrir WhatsApp Web/App com o Boletim Resumido pronto para envio"
              >
                <Share2 size={13} />
                <span>WhatsApp (Resumo)</span>
              </button>
              <button
                type="button"
                onClick={handleCopyWhatsApp}
                className="p-1.5 rounded-lg hover:bg-[#25D366]/20 text-[#128C7E] dark:text-[#25D366] text-xs font-bold transition cursor-pointer"
                title="Copiar texto resumido para WhatsApp"
              >
                {copiedWhatsApp ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
              </button>
              <button
                type="button"
                onClick={() => setPreviewModalType('whatsapp')}
                className="p-1.5 rounded-lg hover:bg-[#25D366]/20 text-[#128C7E] dark:text-[#25D366] text-xs font-bold transition cursor-pointer"
                title="Visualizar texto do WhatsApp antes de enviar"
              >
                <FileText size={14} />
              </button>
            </div>

            {/* Bloco 2: E-mail Corporativo (Versão Completa) */}
            <div className="flex items-center rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 p-1 gap-1">
              <button
                type="button"
                onClick={handleCopyEmail}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs active:scale-95"
                title="Copiar Relatório Operacional Completo e Analítico para E-mail"
              >
                {copiedEmail ? <Check size={13} className="text-white" /> : <Copy size={13} />}
                <span>{copiedEmail ? 'Copiado!' : 'E-mail (Completo)'}</span>
              </button>
              <button
                type="button"
                onClick={handleOpenEmailClient}
                className="p-1.5 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-xs font-bold transition cursor-pointer"
                title="Abrir no cliente de e-mail padrão pré-preenchido"
              >
                <Share2 size={14} />
              </button>
              <button
                type="button"
                onClick={() => setPreviewModalType('email')}
                className="p-1.5 rounded-lg hover:bg-indigo-100 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 text-xs font-bold transition cursor-pointer"
                title="Visualizar texto completo do e-mail"
              >
                <FileText size={14} />
              </button>
            </div>

            {/* Bloco 3: Exportar PDF */}
            <button
              type="button"
              onClick={handleExportPdf}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white text-xs font-black uppercase tracking-wider shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
              title="Gerar e baixar relatório em PDF"
            >
              <Download size={14} />
              <span>Exportar PDF</span>
            </button>
          </div>
        </div>

        {/* Filters Controls Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          {/* Seletor de Tipo */}
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
              Tipo de Boletim
            </label>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setReportType('daily')}
                className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  reportType === 'daily'
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Boletim Diário
              </button>
              <button
                type="button"
                onClick={() => setReportType('weekly')}
                className={`py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  reportType === 'weekly'
                    ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                Boletim Semanal
              </button>
            </div>
          </div>

          {/* Data Inicial */}
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
              Data Inicial
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          {/* Data Final */}
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
              Data Final
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
            />
          </div>

          {/* Atalhos Rápidos */}
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
              Atalhos de Período
            </label>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setQuickPeriod('today')}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer border border-slate-200 dark:border-slate-700"
              >
                Hoje
              </button>
              <button
                type="button"
                onClick={() => setQuickPeriod('week')}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer border border-slate-200 dark:border-slate-700"
              >
                Esta Semana
              </button>
              <button
                type="button"
                onClick={() => setQuickPeriod('month')}
                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer border border-slate-200 dark:border-slate-700"
              >
                Este Mês
              </button>
            </div>
          </div>
        </div>

        {/* Filtros Secundários de Setor e Tipo de Operação */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-500 dark:text-slate-400">Setor:</span>
              <select
                value={sectorFilter}
                onChange={e => setSectorFilter(e.target.value)}
                className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none"
              >
                <option value="ALL">Todos os Setores</option>
                <option value="RECEBIMENTO">Recebimento</option>
                <option value="REBENEFÍCIO">Rebenefício</option>
                <option value="EXPEDIÇÃO">Expedição</option>
                <option value="EMBALAGEM">Embalagem</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <span className="font-bold text-slate-500 dark:text-slate-400">Operação:</span>
              <select
                value={operacaoFilter}
                onChange={e => setOperacaoFilter(e.target.value as any)}
                className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none"
              >
                <option value="ALL">Todas as Operações</option>
                <option value="PROPRIA">Própria (Capricornio)</option>
                <option value="TERCEIRO">Terceiros</option>
              </select>
            </div>
          </div>

          <span className="text-slate-500 dark:text-slate-400 font-semibold">
            {metrics.count} {metrics.count === 1 ? 'registro filtrado' : 'registros filtrados'}
          </span>
        </div>
      </div>

      {/* Painel Estruturado Solicitado pela Gestão: CAPRICORNIO vs TERCEIROS (Volumes do dia, Mês e Ano) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Bloco 1: CAPRICORNIO */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800/60 shadow-sm space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-sky-100 dark:border-sky-900/50">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400">
                <Building2 size={18} />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                  CAPRICORNIO
                </h4>
                <span className="text-[10px] text-slate-400 font-medium">Produção Própria</span>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-sky-50 dark:bg-sky-950 text-sky-600 dark:text-sky-400 border border-sky-200 dark:border-sky-800 font-mono">
              Própria
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <span className="text-[9px] uppercase font-bold text-slate-400 block">
                {volumesSegregadosPeriodos.isSingleDay ? 'Volumes do dia' : 'Volumes do período'}
              </span>
              <span className="text-sm sm:text-base font-black font-mono text-sky-600 dark:text-sky-400 block mt-0.5">
                {volumesSegregadosPeriodos.capricornio.dia.toLocaleString('pt-BR')}
              </span>
              <span className="text-[9px] text-slate-400">sc</span>
            </div>
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <span className="text-[9px] uppercase font-bold text-slate-400 block">Volumes do mês</span>
              <span className="text-sm sm:text-base font-black font-mono text-slate-900 dark:text-slate-100 block mt-0.5">
                {volumesSegregadosPeriodos.capricornio.mes.toLocaleString('pt-BR')}
              </span>
              <span className="text-[9px] text-slate-400">sc</span>
            </div>
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <span className="text-[9px] uppercase font-bold text-slate-400 block">Acumulado ano</span>
              <span className="text-sm sm:text-base font-black font-mono text-slate-900 dark:text-slate-100 block mt-0.5">
                {volumesSegregadosPeriodos.capricornio.ano.toLocaleString('pt-BR')}
              </span>
              <span className="text-[9px] text-slate-400">sc ({volumesSegregadosPeriodos.refYear})</span>
            </div>
          </div>
        </div>

        {/* Bloco 2: TERCEIROS */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-purple-200 dark:border-purple-800/60 shadow-sm space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-purple-100 dark:border-purple-900/50">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
                <Users size={18} />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                  TERCEIROS
                </h4>
                <span className="text-[10px] text-slate-400 font-medium">Prestação de Serviços</span>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-800 font-mono">
              Parceiros
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <span className="text-[9px] uppercase font-bold text-slate-400 block">
                {volumesSegregadosPeriodos.isSingleDay ? 'Volumes do dia' : 'Volumes do período'}
              </span>
              <span className="text-sm sm:text-base font-black font-mono text-purple-600 dark:text-purple-400 block mt-0.5">
                {volumesSegregadosPeriodos.terceiros.dia.toLocaleString('pt-BR')}
              </span>
              <span className="text-[9px] text-slate-400">sc</span>
            </div>
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <span className="text-[9px] uppercase font-bold text-slate-400 block">Volumes do mês</span>
              <span className="text-sm sm:text-base font-black font-mono text-slate-900 dark:text-slate-100 block mt-0.5">
                {volumesSegregadosPeriodos.terceiros.mes.toLocaleString('pt-BR')}
              </span>
              <span className="text-[9px] text-slate-400">sc</span>
            </div>
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <span className="text-[9px] uppercase font-bold text-slate-400 block">Acumulado ano</span>
              <span className="text-sm sm:text-base font-black font-mono text-slate-900 dark:text-slate-100 block mt-0.5">
                {volumesSegregadosPeriodos.terceiros.ano.toLocaleString('pt-BR')}
              </span>
              <span className="text-[9px] text-slate-400">sc ({volumesSegregadosPeriodos.refYear})</span>
            </div>
          </div>
        </div>

        {/* Bloco 3: TOTAL CONSOLIDADO */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/60 shadow-sm space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-emerald-100 dark:border-emerald-900/50">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Layers size={18} />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                  TOTAL CONSOLIDADO
                </h4>
                <span className="text-[10px] text-slate-400 font-medium">Geral da Unidade</span>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 font-mono">
              Consolidado
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <span className="text-[9px] uppercase font-bold text-slate-400 block">
                {volumesSegregadosPeriodos.isSingleDay ? 'Volumes do dia' : 'Volumes do período'}
              </span>
              <span className="text-sm sm:text-base font-black font-mono text-emerald-600 dark:text-emerald-400 block mt-0.5">
                {volumesSegregadosPeriodos.consolidado.dia.toLocaleString('pt-BR')}
              </span>
              <span className="text-[9px] text-slate-400">sc</span>
            </div>
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <span className="text-[9px] uppercase font-bold text-slate-400 block">Volumes do mês</span>
              <span className="text-sm sm:text-base font-black font-mono text-slate-900 dark:text-slate-100 block mt-0.5">
                {volumesSegregadosPeriodos.consolidado.mes.toLocaleString('pt-BR')}
              </span>
              <span className="text-[9px] text-slate-400">sc</span>
            </div>
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60">
              <span className="text-[9px] uppercase font-bold text-slate-400 block">Acumulado ano</span>
              <span className="text-sm sm:text-base font-black font-mono text-slate-900 dark:text-slate-100 block mt-0.5">
                {volumesSegregadosPeriodos.consolidado.ano.toLocaleString('pt-BR')}
              </span>
              <span className="text-[9px] text-slate-400">sc ({volumesSegregadosPeriodos.refYear})</span>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Sacas */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-3">
          <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <Layers size={22} />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
              Volume Total
            </span>
            <div className="text-xl font-black font-mono text-slate-900 dark:text-slate-100">
              {metrics.totalSacas.toLocaleString('pt-BR')} <span className="text-xs font-normal text-slate-400">sc</span>
            </div>
            <span className="text-[10px] text-slate-500">
              {metrics.sacasProprias.toLocaleString('pt-BR')} própr. • {metrics.sacasTerceiros.toLocaleString('pt-BR')} terc.
            </span>
          </div>
        </div>

        {/* Produtividade */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-3">
          <div className="p-3 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <TrendingUp size={22} />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
              Ritmo Médio
            </span>
            <div className="text-xl font-black font-mono text-slate-900 dark:text-slate-100">
              {metrics.produtividadeMedia} <span className="text-xs font-normal text-slate-400">sc/h</span>
            </div>
            <span className="text-[10px] text-slate-500">
              baseado em {metrics.totalHorasProd.toFixed(1)}h produtivas
            </span>
          </div>
        </div>

        {/* Taxa de Utilização */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-3">
          <div className="p-3 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
            <Clock size={22} />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
              Aproveitamento
            </span>
            <div className="text-xl font-black font-mono text-slate-900 dark:text-slate-100">
              {metrics.taxaUtilizacao}%
            </div>
            <span className="text-[10px] text-slate-500">
              {metrics.totalHorasSemProd.toFixed(1)}h ociosas / paradas
            </span>
          </div>
        </div>

        {/* Operação Terceiros */}
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex items-center gap-3">
          <div className="p-3 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Building2 size={22} />
          </div>
          <div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
              Participação Terceiros
            </span>
            <div className="text-xl font-black font-mono text-slate-900 dark:text-slate-100">
              {metrics.totalSacas > 0 ? Math.round((metrics.sacasTerceiros / metrics.totalSacas) * 100) : 0}%
            </div>
            <span className="text-[10px] text-slate-500">
              {metrics.sacasTerceiros.toLocaleString('pt-BR')} sacas processadas
            </span>
          </div>
        </div>
      </div>

      {/* Main Report Content */}
      {reportType === 'daily' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
            <div>
              <h4 className="text-sm font-black uppercase text-slate-900 dark:text-slate-100 tracking-wider">
                Boletim Diário Consolidado por Atividade
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Visualização estruturada dos setores com totais de sacas e ritmos operacionais.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800">
              Período: {startDate} até {endDate}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">Setor</th>
                  <th className="py-3 px-4">Atividade Operacional</th>
                  <th className="py-3 px-4 text-right">Volume (Sacas)</th>
                  <th className="py-3 px-4 text-right">Horas Prod.</th>
                  <th className="py-3 px-4 text-right">Horas Parada</th>
                  <th className="py-3 px-4 text-right">Ritmo (sc/h)</th>
                  <th className="py-3 px-4 text-right">Utilização</th>
                  <th className="py-3 px-4">Observações e Paradas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sectorSummary.map((row, idx) => (
                  <tr 
                    key={idx}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-bold text-slate-700 dark:text-slate-300">
                      {row.setor}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {row.atividade}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black text-slate-900 dark:text-slate-100">
                      {row.producao.toLocaleString('pt-BR')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-700 dark:text-slate-300">
                      {row.horasProd.toFixed(1)}h
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-500">
                      {row.horasSem.toFixed(1)}h
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {row.sacasHora}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-purple-600 dark:text-purple-400">
                      {row.utilizacao}%
                    </td>
                    <td className="py-3 px-4 text-slate-500 dark:text-slate-400 max-w-xs truncate">
                      {row.detalhes}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 dark:bg-slate-800/90 font-black text-slate-900 dark:text-slate-100 border-t-2 border-slate-200 dark:border-slate-700">
                <tr>
                  <td colSpan={2} className="py-3 px-4 uppercase tracking-wider text-xs">
                    Total Geral do Período
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-sm text-emerald-600 dark:text-emerald-400">
                    {metrics.totalSacas.toLocaleString('pt-BR')} sc
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs">
                    {metrics.totalHorasProd.toFixed(1)}h
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-slate-500">
                    {metrics.totalHorasSemProd.toFixed(1)}h
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-emerald-600 dark:text-emerald-400">
                    {metrics.produtividadeMedia} sc/h
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs text-purple-600 dark:text-purple-400">
                    {metrics.taxaUtilizacao}%
                  </td>
                  <td className="py-3 px-4 text-slate-400 font-normal">
                    {metrics.count} lançamentos consolidados
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm space-y-4 p-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h4 className="text-sm font-black uppercase text-slate-900 dark:text-slate-100 tracking-wider">
                Matriz de Produção Semanal
              </h4>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Distribuição diária de sacas de Segunda a Domingo.
              </p>
            </div>
            <span className="text-xs font-mono font-bold text-slate-500">
              Semana de Referência: {startDate}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">Setor</th>
                  <th className="py-3 px-4">Atividade</th>
                  <th className="py-3 px-3 text-right">Seg</th>
                  <th className="py-3 px-3 text-right">Ter</th>
                  <th className="py-3 px-3 text-right">Qua</th>
                  <th className="py-3 px-3 text-right">Qui</th>
                  <th className="py-3 px-3 text-right">Sex</th>
                  <th className="py-3 px-3 text-right">Sáb</th>
                  <th className="py-3 px-3 text-right">Dom</th>
                  <th className="py-3 px-4 text-right font-black">Total Semanal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {weeklyMatrix.rows.map((row: any, idx: number) => (
                  <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 font-bold text-slate-700 dark:text-slate-300">{row.setor}</td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{row.atividade}</td>
                    <td className="py-3 px-3 text-right font-mono">{row.seg ? row.seg.toLocaleString('pt-BR') : '-'}</td>
                    <td className="py-3 px-3 text-right font-mono">{row.ter ? row.ter.toLocaleString('pt-BR') : '-'}</td>
                    <td className="py-3 px-3 text-right font-mono">{row.qua ? row.qua.toLocaleString('pt-BR') : '-'}</td>
                    <td className="py-3 px-3 text-right font-mono">{row.qui ? row.qui.toLocaleString('pt-BR') : '-'}</td>
                    <td className="py-3 px-3 text-right font-mono">{row.sex ? row.sex.toLocaleString('pt-BR') : '-'}</td>
                    <td className="py-3 px-3 text-right font-mono">{row.sab ? row.sab.toLocaleString('pt-BR') : '-'}</td>
                    <td className="py-3 px-3 text-right font-mono">{row.dom ? row.dom.toLocaleString('pt-BR') : '-'}</td>
                    <td className="py-3 px-4 text-right font-mono font-black text-emerald-600 dark:text-emerald-400">
                      {row.total ? row.total.toLocaleString('pt-BR') : '0'} sc
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {/* Modal de Pré-visualização Flutuante */}
      {previewModalType !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
            {/* Modal Header */}
            <div className={`px-6 py-4 flex items-center justify-between border-b ${
              previewModalType === 'whatsapp' 
                ? 'bg-[#25D366]/10 border-[#25D366]/20' 
                : 'bg-indigo-500/10 border-indigo-500/20'
            }`}>
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-xl text-white ${
                  previewModalType === 'whatsapp' ? 'bg-[#25D366]' : 'bg-indigo-600'
                }`}>
                  <FileText size={18} />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900 dark:text-slate-100 uppercase tracking-wide">
                    {previewModalType === 'whatsapp' 
                      ? 'Pré-visualização: WhatsApp (Versão Resumida)' 
                      : 'Pré-visualização: E-mail (Versão Completa)'}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {previewModalType === 'whatsapp' 
                      ? 'Texto conciso formatado com negrito e destaques para envio rápido.' 
                      : 'Texto analítico tabular com todas as métricas, setores e paradas.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPreviewModalType(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                title="Fechar"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto flex-1 bg-slate-950">
              <pre className={`font-mono text-xs leading-relaxed whitespace-pre-wrap select-all ${
                previewModalType === 'whatsapp' ? 'text-emerald-300' : 'text-indigo-200'
              }`}>
                {previewModalType === 'whatsapp' ? generateWhatsAppSummaryText() : generateEmailFullText()}
              </pre>
            </div>

            {/* Modal Footer Actions */}
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px] text-slate-400 font-medium">
                {previewModalType === 'whatsapp' 
                  ? 'Pronto para colar em grupos ou enviar via Web WhatsApp.' 
                  : 'Pronto para colar no corpo da sua mensagem de e-mail corporativo.'}
              </span>

              <div className="flex items-center gap-2">
                {previewModalType === 'whatsapp' ? (
                  <>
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
                        setPreviewModalType(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Share2 size={14} />
                      <span>Abrir no WhatsApp</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedEmail ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                      <span>{copiedEmail ? 'Copiado!' : 'Copiar Texto'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleOpenEmailClient();
                        setPreviewModalType(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <Share2 size={14} />
                      <span>Abrir Cliente de E-mail</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
