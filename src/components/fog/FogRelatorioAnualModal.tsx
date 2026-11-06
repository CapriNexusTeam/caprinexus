// src/components/fog/FogRelatorioAnualModal.tsx
// Modal e Relatório Oficial Anual Consolidado de Termonebulização e Dedetização
// Agrupamento detalhado mês a mês com status de concluídas e pendentes/agendadas futuras

import React, { useState, useMemo } from 'react';
import { FogApplication, FogServiceType, FOG_DOCUMENT_CODE, FOG_DOCUMENT_REV } from './types';
import { 
  X, 
  Printer, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Ban, 
  Bug, 
  Building2, 
  Flame, 
  FileText,
  Filter,
  Layers,
  ChevronDown
} from 'lucide-react';
import { MESES_NOMES, normalizarTipoServico, SERVICE_CONFIG } from './fogHelpers';

interface FogRelatorioAnualModalProps {
  isOpen: boolean;
  onClose: () => void;
  applications: FogApplication[];
  initialYear: number;
  availableYears?: number[];
}

export const FogRelatorioAnualModal: React.FC<FogRelatorioAnualModalProps> = ({
  isOpen,
  onClose,
  applications,
  initialYear,
  availableYears = [2024, 2025, 2026, 2027, 2028]
}) => {
  const [selectedYear, setSelectedYear] = useState<number>(initialYear || new Date().getFullYear());
  const [statusFilter, setStatusFilter] = useState<'TODOS' | 'REALIZADO' | 'PENDENTE_AGENDADO' | 'CANCELADO'>('TODOS');
  const [serviceFilter, setServiceFilter] = useState<string>('TODOS');

  // Atualiza o ano inicial se mudar externamente
  React.useEffect(() => {
    if (initialYear) {
      setSelectedYear(initialYear);
    }
  }, [initialYear]);

  // Se o modal estiver fechado, não renderiza
  if (!isOpen) return null;

  // Data e hora de emissão no padrão brasileiro (Rule 21)
  const dataEmissaoFormatada = useMemo(() => {
    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} às ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }, []);

  // Formata data ISO (YYYY-MM-DD) para padrão brasileiro com dia da semana
  const formatarDataComDiaSemana = (isoDate: string): { dataFmt: string; diaSemana: string } => {
    if (!isoDate) return { dataFmt: '—', diaSemana: '' };
    try {
      const parts = isoDate.split('-');
      if (parts.length !== 3) return { dataFmt: isoDate, diaSemana: '' };
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const d = parseInt(parts[2], 10);
      const dateObj = new Date(y, m, d);
      
      const diasAbrev = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
      const diaSemana = diasAbrev[dateObj.getDay()] || '';
      const pad = (n: number) => n.toString().padStart(2, '0');
      return {
        dataFmt: `${pad(d)}/${pad(m + 1)}/${y}`,
        diaSemana
      };
    } catch {
      return { dataFmt: isoDate, diaSemana: '' };
    }
  };

  // Aplicações do ano selecionado
  const appsDoAno = useMemo(() => {
    return applications.filter(app => {
      if (app.ano === selectedYear) return true;
      if (app.data && app.data.startsWith(`${selectedYear}-`)) return true;
      return false;
    });
  }, [applications, selectedYear]);

  // Métricas do resumo executivo anual
  const estatisticasAnuais = useMemo(() => {
    const total = appsDoAno.length;
    const concluidas = appsDoAno.filter(a => a.status === 'REALIZADO').length;
    const agendadas = appsDoAno.filter(a => a.status === 'AGENDADO').length;
    const pendentes = appsDoAno.filter(a => a.status === 'PENDENTE').length;
    const canceladas = appsDoAno.filter(a => a.status === 'CANCELADO').length;
    const pendentesEFuturas = agendadas + pendentes;
    const percentualConclusao = total > 0 ? Math.round((concluidas / total) * 100) : 0;

    // Distribuição por tipo de serviço normalizado
    const porServico = {
      armazemPortaria: {
        total: 0,
        realizados: 0,
        pendentes: 0
      },
      escritorio: {
        total: 0,
        realizados: 0,
        pendentes: 0
      },
      fogArmazem: {
        total: 0,
        realizados: 0,
        pendentes: 0
      }
    };

    appsDoAno.forEach(app => {
      const norm = normalizarTipoServico(app);
      const isConcluido = app.status === 'REALIZADO';
      if (norm === 'Dedetização — Armazém e Portaria') {
        porServico.armazemPortaria.total++;
        if (isConcluido) porServico.armazemPortaria.realizados++;
        else porServico.armazemPortaria.pendentes++;
      } else if (norm === 'Dedetização — Escritório') {
        porServico.escritorio.total++;
        if (isConcluido) porServico.escritorio.realizados++;
        else porServico.escritorio.pendentes++;
      } else {
        porServico.fogArmazem.total++;
        if (isConcluido) porServico.fogArmazem.realizados++;
        else porServico.fogArmazem.pendentes++;
      }
    });

    return {
      total,
      concluidas,
      agendadas,
      pendentes,
      pendentesEFuturas,
      canceladas,
      percentualConclusao,
      porServico
    };
  }, [appsDoAno]);

  // Agrupamento detalhado por mês (1 a 12) com os filtros aplicados
  const mesesDetalhados = useMemo(() => {
    return MESES_NOMES.map((nomeMes, index) => {
      const mesNum = index + 1;
      
      // Filtra aplicações deste mês
      let appsDoMes = appsDoAno.filter(app => {
        if (app.mes === mesNum) return true;
        if (app.data) {
          const parts = app.data.split('-');
          return parts.length === 3 && parseInt(parts[1], 10) === mesNum;
        }
        return false;
      });

      // Ordena cronologicamente por dia e horário
      appsDoMes.sort((a, b) => {
        const dataA = a.data || '';
        const dataB = b.data || '';
        if (dataA !== dataB) return dataA.localeCompare(dataB);
        const horaA = a.horaInicio || '';
        const horaB = b.horaInicio || '';
        return horaA.localeCompare(horaB);
      });

      // Estatísticas brutas do mês antes de filtros visuais
      const totalMes = appsDoMes.length;
      const concluidasMes = appsDoMes.filter(a => a.status === 'REALIZADO').length;
      const pendentesMes = appsDoMes.filter(a => a.status === 'PENDENTE').length;
      const agendadasMes = appsDoMes.filter(a => a.status === 'AGENDADO').length;
      const canceladasMes = appsDoMes.filter(a => a.status === 'CANCELADO').length;

      // Aplica filtro de status se ativo
      if (statusFilter === 'REALIZADO') {
        appsDoMes = appsDoMes.filter(a => a.status === 'REALIZADO');
      } else if (statusFilter === 'PENDENTE_AGENDADO') {
        appsDoMes = appsDoMes.filter(a => a.status === 'PENDENTE' || a.status === 'AGENDADO');
      } else if (statusFilter === 'CANCELADO') {
        appsDoMes = appsDoMes.filter(a => a.status === 'CANCELADO');
      }

      // Aplica filtro de tipo de serviço se ativo
      if (serviceFilter !== 'TODOS') {
        appsDoMes = appsDoMes.filter(a => normalizarTipoServico(a) === serviceFilter);
      }

      return {
        mesNum,
        nomeMes,
        totalMes,
        concluidasMes,
        pendentesMes,
        agendadasMes,
        canceladasMes,
        aplicacoes: appsDoMes
      };
    });
  }, [appsDoAno, statusFilter, serviceFilter]);

  // Dispara a impressão do navegador
  const handlePrint = () => {
    window.print();
  };

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto print:p-0 print:m-0 print:bg-white print:overflow-visible print:static"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden animate-reveal-down print:border-none print:shadow-none print:max-h-none print:rounded-none print:overflow-visible print:w-full print:max-w-none print:bg-white print:text-black">
        
        {/* BARRA SUPERIOR DE CONTROLES E AÇÕES (OCULTA NA IMPRESSÃO) */}
        <div className="p-3.5 sm:p-4 bg-slate-100/90 dark:bg-slate-950/90 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shrink-0 print:hidden select-none">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/15 text-amber-500 border border-amber-500/30">
              <Printer size={18} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <span>Relatório Anual de Termonebulização e Dedetização</span>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-600 dark:text-amber-400 font-bold border border-amber-500/30">
                  {selectedYear}
                </span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Visualização consolidada mensal para acompanhamento e emissão para auditoria ou SGQ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            {/* Seletor de Ano */}
            <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
              <Calendar size={13} className="text-amber-500" />
              <span className="font-bold text-[11px] text-slate-500">Ano:</span>
              <select
                value={selectedYear}
                onChange={e => setSelectedYear(parseInt(e.target.value, 10))}
                className="bg-transparent font-black text-amber-600 dark:text-amber-400 focus:outline-none cursor-pointer"
              >
                {availableYears.map(yr => (
                  <option key={yr} value={yr} className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200">
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            {/* Filtro de Status */}
            <div className="flex items-center gap-1.5 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
              <Filter size={13} className="text-slate-400" />
              <select
                value={statusFilter}
                onChange={e => setStatusFilter(e.target.value as any)}
                className="bg-transparent font-medium text-slate-700 dark:text-slate-300 focus:outline-none cursor-pointer text-xs"
              >
                <option value="TODOS" className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200">Todos os Status</option>
                <option value="REALIZADO" className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200">Somente Concluídas</option>
                <option value="PENDENTE_AGENDADO" className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200">Pendentes e Futuras</option>
                <option value="CANCELADO" className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200">Canceladas</option>
              </select>
            </div>

            {/* Botão de Impressão */}
            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-sm transition active:scale-95 cursor-pointer"
              title="Imprimir documento ou salvar em PDF"
            >
              <Printer size={14} />
              <span>Imprimir / Salvar PDF</span>
            </button>

            {/* Botão Fechar */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-800 transition cursor-pointer"
              title="Fechar visualização"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* ÁREA ROLÁVEL COM O RELATÓRIO OFICIAL (IMPRESSÃO A4 PURA) */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-6 print:p-0 print:m-0 print:overflow-visible print:space-y-4">
          
          {/* CABEÇALHO DO DOCUMENTO CONTROLADO */}
          <div className="border-2 border-slate-800 dark:border-slate-700 rounded-xl overflow-hidden print:border-slate-800 print:rounded-none">
            <div className="grid grid-cols-12 divide-y-2 sm:divide-y-0 sm:divide-x-2 divide-slate-800 dark:divide-slate-700 print:divide-slate-800 text-xs bg-white dark:bg-slate-950 print:bg-white">
              
              {/* Identificação Institucional */}
              <div className="col-span-12 sm:col-span-3 p-3.5 flex flex-col items-center justify-center text-center bg-slate-50 dark:bg-slate-900/60 print:bg-slate-50">
                <span className="font-black text-base tracking-wider uppercase text-slate-900 dark:text-white print:text-black">
                  CAPRINEXUS
                </span>
                <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                  Manejo Integrado de Pragas
                </span>
                <span className="text-[9px] text-slate-400 mt-0.5">
                  Armazenagem e Operações
                </span>
              </div>

              {/* Título Oficial do Documento */}
              <div className="col-span-12 sm:col-span-6 p-3.5 flex flex-col items-center justify-center text-center">
                <span className="font-black text-sm sm:text-base uppercase tracking-tight text-slate-900 dark:text-white print:text-black">
                  RELATÓRIO ANUAL DE TERMONEBULIZAÇÃO E DEDETIZAÇÃO
                </span>
                <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 print:text-slate-700 mt-0.5">
                  Cronograma e Histórico Consolidado de Aplicações — Exercício {selectedYear}
                </span>
              </div>

              {/* Metadados e Código Documental */}
              <div className="col-span-12 sm:col-span-3 p-3 flex flex-col justify-center text-[10px] sm:text-[11px] font-mono space-y-0.5 bg-slate-50 dark:bg-slate-900/60 print:bg-slate-50 text-slate-700 dark:text-slate-300 print:text-slate-800">
                <div><span className="font-bold">Código:</span> {FOG_DOCUMENT_CODE}</div>
                <div><span className="font-bold">Revisão:</span> {FOG_DOCUMENT_REV}</div>
                <div><span className="font-bold">Exercício:</span> {selectedYear}</div>
                <div><span className="font-bold">Emissão:</span> {dataEmissaoFormatada}</div>
              </div>
            </div>
          </div>

          {/* 1. RESUMO EXECUTIVO DO EXERCÍCIO (INDICADORES ANUAIS) */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 print:bg-white print:border-slate-300 print:p-3 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <h4 className="font-black text-xs sm:text-sm uppercase tracking-wider text-slate-900 dark:text-slate-100 flex items-center gap-2 print:text-black">
                <Layers size={15} className="text-amber-500 print:hidden" />
                <span>1. Resumo Executivo e Cumprimento Anual</span>
              </h4>
              <span className="text-[11px] font-mono font-bold text-slate-500">
                Taxa de Realização: <strong className="text-emerald-600 dark:text-emerald-400 print:text-black">{estatisticasAnuais.percentualConclusao}%</strong>
              </span>
            </div>

            {/* Cards de Métricas Principais */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              <div className="p-2.5 sm:p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 print:border-slate-300 print:bg-slate-50 text-center">
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Programado</span>
                <span className="text-xl sm:text-2xl font-black font-mono text-slate-900 dark:text-white print:text-black">
                  {estatisticasAnuais.total}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Serviços no ano</span>
              </div>

              <div className="p-2.5 sm:p-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 dark:bg-emerald-950/30 print:border-emerald-600 print:bg-emerald-50 text-center">
                <span className="text-[10px] uppercase font-bold text-emerald-700 dark:text-emerald-400 print:text-emerald-800 block">
                  Concluídas / Realizadas
                </span>
                <span className="text-xl sm:text-2xl font-black font-mono text-emerald-600 dark:text-emerald-400 print:text-emerald-900">
                  {estatisticasAnuais.concluidas}
                </span>
                <span className="text-[10px] text-emerald-600 dark:text-emerald-500 print:text-emerald-800 block mt-0.5">
                  {estatisticasAnuais.percentualConclusao}% executado
                </span>
              </div>

              <div className="p-2.5 sm:p-3 rounded-lg border border-blue-500/30 bg-blue-500/10 dark:bg-blue-950/30 print:border-blue-600 print:bg-blue-50 text-center">
                <span className="text-[10px] uppercase font-bold text-blue-700 dark:text-blue-400 print:text-blue-800 block">
                  Pendentes e Futuras
                </span>
                <span className="text-xl sm:text-2xl font-black font-mono text-blue-600 dark:text-blue-400 print:text-blue-900">
                  {estatisticasAnuais.pendentesEFuturas}
                </span>
                <span className="text-[10px] text-blue-600 dark:text-blue-500 print:text-blue-800 block mt-0.5">
                  {estatisticasAnuais.agendadas} agendadas • {estatisticasAnuais.pendentes} pendentes
                </span>
              </div>

              <div className="p-2.5 sm:p-3 rounded-lg border border-rose-500/30 bg-rose-500/10 dark:bg-rose-950/30 print:border-rose-600 print:bg-rose-50 text-center">
                <span className="text-[10px] uppercase font-bold text-rose-700 dark:text-rose-400 print:text-rose-800 block">
                  Canceladas
                </span>
                <span className="text-xl sm:text-2xl font-black font-mono text-rose-600 dark:text-rose-400 print:text-rose-900">
                  {estatisticasAnuais.canceladas}
                </span>
                <span className="text-[10px] text-rose-500 block mt-0.5">Aplicações canceladas</span>
              </div>
            </div>

            {/* Resumo por Categoria de Serviço */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
              <div className="p-2 rounded-lg bg-white dark:bg-slate-900 print:bg-white border border-slate-200 dark:border-slate-800 print:border-slate-300 flex items-center justify-between">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="w-2.5 h-2.5 rounded-full bg-rose-500 shrink-0"></div>
                  <span className="font-bold text-[11px] truncate text-slate-800 dark:text-slate-200 print:text-black">
                    Armazém e Portaria:
                  </span>
                </div>
                <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-400 print:text-black shrink-0">
                  {estatisticasAnuais.porServico.armazemPortaria.realizados} de {estatisticasAnuais.porServico.armazemPortaria.total}
                </span>
              </div>

              <div className="p-2 rounded-lg bg-white dark:bg-slate-900 print:bg-white border border-slate-200 dark:border-slate-800 print:border-slate-300 flex items-center justify-between">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="w-2.5 h-2.5 rounded-full bg-sky-400 shrink-0"></div>
                  <span className="font-bold text-[11px] truncate text-slate-800 dark:text-slate-200 print:text-black">
                    Escritório Administrativo:
                  </span>
                </div>
                <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-400 print:text-black shrink-0">
                  {estatisticasAnuais.porServico.escritorio.realizados} de {estatisticasAnuais.porServico.escritorio.total}
                </span>
              </div>

              <div className="p-2 rounded-lg bg-white dark:bg-slate-900 print:bg-white border border-slate-200 dark:border-slate-800 print:border-slate-300 flex items-center justify-between">
                <div className="flex items-center gap-1.5 min-w-0">
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0"></div>
                  <span className="font-bold text-[11px] truncate text-slate-800 dark:text-slate-200 print:text-black">
                    FOG — Termonebulização:
                  </span>
                </div>
                <span className="font-mono text-[11px] font-bold text-slate-600 dark:text-slate-400 print:text-black shrink-0">
                  {estatisticasAnuais.porServico.fogArmazem.realizados} de {estatisticasAnuais.porServico.fogArmazem.total}
                </span>
              </div>
            </div>
          </div>

          {/* 2. DETALHAMENTO MÊS A MÊS (JANEIRO A DEZEMBRO) */}
          <div className="space-y-4">
            <div className="border-b-2 border-slate-800 dark:border-slate-700 print:border-slate-800 pb-1.5 flex items-center justify-between">
              <h4 className="font-black text-xs sm:text-sm uppercase tracking-wider text-slate-900 dark:text-slate-100 flex items-center gap-2 print:text-black">
                <Calendar size={15} className="text-amber-500 print:hidden" />
                <span>2. Cronograma Detalhado Mensal (Janeiro a Dezembro de {selectedYear})</span>
              </h4>
              <span className="text-[10px] text-slate-400 font-bold uppercase print:text-slate-600">
                Padrão Rastreabilidade SGQ
              </span>
            </div>

            {/* LISTAGEM DOS 12 MESES */}
            <div className="space-y-4">
              {mesesDetalhados.map(mes => {
                const temAplicacoes = mes.aplicacoes.length > 0;

                return (
                  <div 
                    key={mes.mesNum}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 print:border-slate-400 overflow-hidden bg-white dark:bg-slate-900/60 print:bg-white print:break-inside-avoid shadow-xs"
                  >
                    {/* Cabeçalho do Mês */}
                    <div className="px-3.5 py-2.5 bg-slate-100/90 dark:bg-slate-800/60 print:bg-slate-100 border-b border-slate-200 dark:border-slate-800 print:border-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-500 print:bg-black"></span>
                        <h5 className="font-black text-xs sm:text-sm uppercase tracking-wider text-slate-900 dark:text-white print:text-black">
                          {mes.nomeMes} de {selectedYear}
                        </h5>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 print:bg-slate-200 text-slate-700 dark:text-slate-300 print:text-black font-bold">
                          {mes.totalMes} {mes.totalMes === 1 ? 'serviço' : 'serviços'}
                        </span>
                      </div>

                      {/* Resumo do Mês */}
                      <div className="flex items-center gap-2 text-[10px] font-bold font-mono text-slate-500 print:text-slate-700 flex-wrap">
                        {mes.concluidasMes > 0 && (
                          <span className="text-emerald-600 dark:text-emerald-400 print:text-emerald-800">
                            ✓ {mes.concluidasMes} concluída(s)
                          </span>
                        )}
                        {mes.agendadasMes > 0 && (
                          <span className="text-blue-600 dark:text-blue-400 print:text-blue-800">
                            • {mes.agendadasMes} agendada(s)
                          </span>
                        )}
                        {mes.pendentesMes > 0 && (
                          <span className="text-amber-600 dark:text-amber-400 print:text-amber-800">
                            ⚠ {mes.pendentesMes} pendente(s)
                          </span>
                        )}
                        {mes.canceladasMes > 0 && (
                          <span className="text-rose-600 dark:text-rose-400 print:text-rose-800">
                            ✕ {mes.canceladasMes} cancelada(s)
                          </span>
                        )}
                        {mes.totalMes === 0 && (
                          <span className="text-slate-400 italic">Sem programação</span>
                        )}
                      </div>
                    </div>

                    {/* Conteúdo do Mês: Tabela de Aplicações */}
                    {!temAplicacoes ? (
                      <div className="p-3 text-center text-xs text-slate-400 italic bg-slate-50/40 dark:bg-slate-950/20 print:bg-white">
                        Nenhuma aplicação registrada ou agendada para {mes.nomeMes.toLowerCase()} de {selectedYear}.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-slate-50 dark:bg-slate-950/60 print:bg-slate-50 text-[10px] font-black uppercase text-slate-600 dark:text-slate-400 print:text-black border-b border-slate-200 dark:border-slate-800 print:border-slate-400">
                              <th className="py-2 px-3 w-28">Data / Horário</th>
                              <th className="py-2 px-3">Serviço e Técnica</th>
                              <th className="py-2 px-3">Setor / Local</th>
                              <th className="py-2 px-3">Prestador / Responsável</th>
                              <th className="py-2 px-3 text-center w-28">Status</th>
                              <th className="py-2 px-3">Observações / Detalhes</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 print:divide-slate-300">
                            {mes.aplicacoes.map(app => {
                              const { dataFmt, diaSemana } = formatarDataComDiaSemana(app.data);
                              const normTipo = normalizarTipoServico(app);
                              const isRealizado = app.status === 'REALIZADO';
                              const isPendente = app.status === 'PENDENTE';
                              const isAgendado = app.status === 'AGENDADO';
                              const isCancelado = app.status === 'CANCELADO';

                              return (
                                <tr 
                                  key={app.id} 
                                  className={`hover:bg-slate-50/70 dark:hover:bg-slate-800/40 print:hover:bg-white transition-colors ${
                                    isCancelado ? 'opacity-60 bg-rose-500/5' : ''
                                  }`}
                                >
                                  {/* 1. DATA E HORÁRIO */}
                                  <td className="py-2.5 px-3 align-top font-mono">
                                    <div className="font-bold text-slate-900 dark:text-slate-100 print:text-black whitespace-nowrap">
                                      {dataFmt} {diaSemana && <span className="text-[10px] text-slate-400 font-sans">({diaSemana})</span>}
                                    </div>
                                    {(app.horaInicio || app.horaTermino) && (
                                      <div className="text-[10px] text-slate-500 dark:text-slate-400 print:text-slate-700 whitespace-nowrap flex items-center gap-1 mt-0.5">
                                        <Clock size={10} className="shrink-0 print:hidden" />
                                        <span>
                                          {app.horaInicio || ''}{app.horaTermino ? ` às ${app.horaTermino}` : ''}
                                        </span>
                                      </div>
                                    )}
                                  </td>

                                  {/* 2. SERVIÇO E TÉCNICA */}
                                  <td className="py-2.5 px-3 align-top">
                                    <div className="font-bold text-slate-900 dark:text-slate-100 print:text-black">
                                      {app.tipoServico || normTipo}
                                    </div>
                                    {app.metodo && (
                                      <div className="text-[10px] text-slate-500 dark:text-slate-400 print:text-slate-700 uppercase tracking-tight mt-0.5">
                                        {app.metodo}
                                      </div>
                                    )}
                                  </td>

                                  {/* 3. SETOR / LOCAL */}
                                  <td className="py-2.5 px-3 align-top">
                                    <div className="font-medium text-slate-800 dark:text-slate-200 print:text-black">
                                      {app.galpaoSetor || 'Armazém Geral'}
                                    </div>
                                    {app.volumeM3 ? (
                                      <div className="text-[10px] font-mono text-slate-400 print:text-slate-600 mt-0.5">
                                        {app.volumeM3.toLocaleString('pt-BR')} m³
                                      </div>
                                    ) : null}
                                  </td>

                                  {/* 4. PRESTADOR / RESPONSÁVEL */}
                                  <td className="py-2.5 px-3 align-top">
                                    <div className="text-slate-800 dark:text-slate-200 print:text-black">
                                      {app.empresaExecutora || app.responsavelTecnico || 'Empresa Especializada'}
                                    </div>
                                    {app.aplicador && app.aplicador !== app.empresaExecutora && (
                                      <div className="text-[10px] text-slate-400 print:text-slate-600">
                                        Aplicador: {app.aplicador}
                                      </div>
                                    )}
                                  </td>

                                  {/* 5. STATUS DA APLICAÇÃO */}
                                  <td className="py-2.5 px-3 align-top text-center">
                                    {isRealizado && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 print:border-emerald-700 print:text-emerald-900 print:bg-emerald-50 whitespace-nowrap">
                                        <CheckCircle2 size={11} />
                                        <span>Concluída</span>
                                      </span>
                                    )}
                                    {isAgendado && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 print:border-blue-700 print:text-blue-900 print:bg-blue-50 whitespace-nowrap">
                                        <Clock size={11} />
                                        <span>Agendada</span>
                                      </span>
                                    )}
                                    {isPendente && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 print:border-amber-700 print:text-amber-900 print:bg-amber-50 whitespace-nowrap">
                                        <AlertCircle size={11} />
                                        <span>Pendente</span>
                                      </span>
                                    )}
                                    {isCancelado && (
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 print:border-rose-700 print:text-rose-900 print:bg-rose-50 whitespace-nowrap">
                                        <Ban size={11} />
                                        <span>Cancelada</span>
                                      </span>
                                    )}
                                  </td>

                                  {/* 6. OBSERVAÇÕES E PRODUTOS */}
                                  <td className="py-2.5 px-3 align-top text-[11px] text-slate-600 dark:text-slate-300 print:text-slate-800">
                                    {app.produtoQuimico ? (
                                      <div>
                                        <span className="font-bold">Produto:</span> {app.produtoQuimico}
                                        {app.loteProduto ? ` (Lote: ${app.loteProduto})` : ''}
                                      </div>
                                    ) : null}
                                    {app.observacoes ? (
                                      <div className="text-[10px] text-slate-500 dark:text-slate-400 print:text-slate-600 italic">
                                        {app.observacoes}
                                      </div>
                                    ) : null}
                                    {!app.produtoQuimico && !app.observacoes && (
                                      <span className="text-slate-400">—</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3. TERMO DE HOMOLOGAÇÃO E ASSINATURAS (CONFORMIDADE SGQ E AUDITORIAS) */}
          <div className="border border-slate-300 dark:border-slate-800 print:border-slate-800 rounded-xl p-4 bg-slate-50/50 dark:bg-slate-950/30 print:bg-white print:rounded-none space-y-4 print:break-inside-avoid">
            <h4 className="font-black text-xs uppercase tracking-wider text-slate-800 dark:text-slate-200 print:text-black border-b border-slate-200 dark:border-slate-800 pb-1">
              3. Homologação Técnica e Validação de Conformidade Sanitária
            </h4>
            <p className="text-[10px] leading-relaxed text-slate-500 dark:text-slate-400 print:text-slate-700">
              Atestamos que os serviços de controle de pragas, desinfestação, pulverização residual e termonebulização
              constantes neste relatório foram programados e executados em estrita conformidade com as normas sanitárias
              vigentes e com o Procedimento Operacional Padrão {FOG_DOCUMENT_CODE} ({FOG_DOCUMENT_REV}). Os produtos
              utilizados possuem registro ativo nos órgãos competentes (MAPA / ANVISA).
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 pt-4">
              <div className="text-center">
                <div className="border-t border-slate-400 dark:border-slate-600 print:border-black pt-2 mx-8">
                  <span className="font-bold text-xs block text-slate-900 dark:text-white print:text-black">
                    Responsável Técnico / Operações
                  </span>
                  <span className="text-[10px] text-slate-500 block">
                    Coordenação de Manutenção e Armazém
                  </span>
                </div>
              </div>

              <div className="text-center">
                <div className="border-t border-slate-400 dark:border-slate-600 print:border-black pt-2 mx-8">
                  <span className="font-bold text-xs block text-slate-900 dark:text-white print:text-black">
                    Gestão da Qualidade e SGQ
                  </span>
                  <span className="text-[10px] text-slate-500 block">
                    Caprinexus — Controle Sanitário
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* RODAPÉ DO DOCUMENTO IMPRESSO */}
          <div className="text-center text-[10px] text-slate-400 dark:text-slate-500 print:text-slate-600 font-mono pt-2 border-t border-slate-100 dark:border-slate-800 print:border-slate-300">
            Documento emitido eletronicamente via Sistema Caprinexus • {dataEmissaoFormatada} • Página 1 de 1
          </div>
        </div>
      </div>
    </div>
  );
};
