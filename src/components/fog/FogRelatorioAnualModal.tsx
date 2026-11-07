// src/components/fog/FogRelatorioAnualModal.tsx
// Modal e Relatório Oficial Anual Consolidado de Termonebulização e Dedetização
// Agrupamento detalhado mês a mês com status de concluídas e pendentes/agendadas futuras.
// Integração de Área de Impressão Isolada com preservação estrita de source of truth e layout oficial.

import React, { useState, useMemo } from 'react';
import { FogApplication } from './types';
import {
  X,
  Printer,
  Calendar,
  Filter
} from 'lucide-react';
import { MESES_NOMES, normalizarTipoServico } from './fogHelpers';
import {
  FogAnnualReportPrintDocument,
  FogRelatorioEstatisticas,
  FogMesDetalhado
} from './FogAnnualReportPrintDocument';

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
  availableYears = [2024, 2025, 2026, 2027, 2028, 2029, 2030]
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

  // Data e hora de emissão no padrão brasileiro (Rule 21)
  const dataEmissaoFormatada = useMemo(() => {
    const now = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} às ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }, []);

  // Aplicações do ano selecionado
  const appsDoAno = useMemo(() => {
    return (applications || []).filter(app => {
      if (app.ano === selectedYear) return true;
      if (app.data && app.data.startsWith(`${selectedYear}-`)) return true;
      return false;
    });
  }, [applications, selectedYear]);

  // Métricas do resumo executivo anual (SOURCE OF TRUTH COMPARTILHADA)
  const estatisticasAnuais = useMemo<FogRelatorioEstatisticas>(() => {
    const total = appsDoAno.length;
    const concluidas = appsDoAno.filter(a => a.status === 'REALIZADO').length;
    const agendadas = appsDoAno.filter(a => a.status === 'AGENDADO').length;
    const pendentes = appsDoAno.filter(a => a.status === 'PENDENTE').length;
    const canceladas = appsDoAno.filter(a => a.status === 'CANCELADO').length;
    const pendentesEFuturas = agendadas + pendentes;
    const percentualConclusao = total > 0 ? Math.round((concluidas / total) * 100) : 0;

    // Distribuição por tipo de serviço normalizado
    const porServico = {
      armazemPortaria: { total: 0, realizados: 0 },
      escritorio: { total: 0, realizados: 0 },
      fogArmazem: { total: 0, realizados: 0 }
    };

    appsDoAno.forEach(app => {
      const norm = normalizarTipoServico(app);
      const isConcluido = app.status === 'REALIZADO';
      if (norm === 'Dedetização — Armazém e Portaria') {
        porServico.armazemPortaria.total++;
        if (isConcluido) porServico.armazemPortaria.realizados++;
      } else if (norm === 'Dedetização — Escritório') {
        porServico.escritorio.total++;
        if (isConcluido) porServico.escritorio.realizados++;
      } else {
        porServico.fogArmazem.total++;
        if (isConcluido) porServico.fogArmazem.realizados++;
      }
    });

    return {
      total,
      concluidas,
      agendadas,
      pendentes,
      canceladas,
      pendentesEFuturas,
      percentualConclusao,
      porServico
    };
  }, [appsDoAno]);

  // Agrupamento detalhado por mês (1 a 12) com os filtros aplicados
  const mesesDetalhados = useMemo<FogMesDetalhado[]>(() => {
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

  // Dispara a impressão isolada do relatório anual com nome sugerido de PDF
  const handlePrint = () => {
    const originalTitle = document.title;
    document.title = `Relatorio_Anual_Termonebulizacao_Dedetizacao_${selectedYear}`;
    window.print();
    setTimeout(() => {
      document.title = originalTitle;
    }, 1000);
  };

  // Se o modal estiver fechado, não renderiza a árvore visual
  if (!isOpen) return null;

  return (
    <>
      {/* =========================================================================
          ESTILOS GLOBAIS DE IMPRESSÃO ISOLADA (@media print)
          Garante que NENHUM elemento de cabeçalho, sidebar, menu ou calendário seja impresso.
          Apenas o container #fog-annual-report-print-root será renderizado na folha A4.
         ========================================================================= */}
      <style>{`
        @media print {
          html, body, #root {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            overflow: visible !important;
            height: auto !important;
            min-height: 100% !important;
            zoom: 1 !important;
          }
          body * {
            visibility: hidden !important;
          }
          #fog-annual-report-print-root,
          #fog-annual-report-print-root * {
            visibility: visible !important;
          }
          #fog-annual-report-print-root {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            display: block !important;
            background: #ffffff !important;
            color: #000000 !important;
            z-index: 999999 !important;
          }
          .report-month-block {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
            margin-bottom: 12px !important;
          }
          .report-signatures-block {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
            margin-top: 16px !important;
          }
          .report-section-avoid {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          @page {
            size: A4 portrait;
            margin: 10mm 8mm 10mm 8mm;
          }
        }
      `}</style>

      {/* ÁREA DE IMPRESSÃO ISOLADA (Oculta na tela via print:block e capturada pelo print) */}
      <div id="fog-annual-report-print-root" className="hidden print:block">
        <FogAnnualReportPrintDocument
          selectedYear={selectedYear}
          dataEmissaoFormatada={dataEmissaoFormatada}
          estatisticas={estatisticasAnuais}
          mesesDetalhados={mesesDetalhados}
          statusFilter={statusFilter}
          isPrintOnly={true}
        />
      </div>

      {/* MODAL INTERATIVA NA TELA */}
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto print:hidden"
        onClick={e => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden animate-reveal-down select-none">

          {/* BARRA SUPERIOR DE CONTROLES E AÇÕES */}
          <div className="p-3.5 sm:p-4 bg-slate-100/90 dark:bg-slate-950/90 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shrink-0">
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

              {/* Botão de Impressão Oficial */}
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

          {/* DOCUMENTO RENDERIZADO DENTRO DA MODAL */}
          <div className="flex-1 overflow-y-auto">
            <FogAnnualReportPrintDocument
              selectedYear={selectedYear}
              dataEmissaoFormatada={dataEmissaoFormatada}
              estatisticas={estatisticasAnuais}
              mesesDetalhados={mesesDetalhados}
              statusFilter={statusFilter}
              isPrintOnly={false}
            />
          </div>
        </div>
      </div>
    </>
  );
};
