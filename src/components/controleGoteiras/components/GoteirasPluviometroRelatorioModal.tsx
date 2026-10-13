// src/components/controleGoteiras/components/GoteirasPluviometroRelatorioModal.tsx
// Modal Executivo de Relatório de Pluviometria, Clima e Cruzamento Chuva x Goteiras

import React, { useMemo, useState } from 'react';
import { 
  X, 
  Printer, 
  Copy, 
  Check, 
  Droplets, 
  FileSpreadsheet, 
  Calendar, 
  Building2, 
  ShieldCheck, 
  TrendingUp,
  CloudRain
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { PluviometroRegistro, GoteiraRecord } from '../types';

interface GoteirasPluviometroRelatorioModalProps {
  isOpen: boolean;
  onClose: () => void;
  registrosPluv: PluviometroRegistro[];
  recordsGoteiras: GoteiraRecord[];
  filtroMesAnoDescricao?: string;
}

export const GoteirasPluviometroRelatorioModal: React.FC<GoteirasPluviometroRelatorioModalProps> = ({
  isOpen,
  onClose,
  registrosPluv,
  recordsGoteiras,
  filtroMesAnoDescricao = 'Período Completo'
}) => {
  const [copiedEmail, setCopiedEmail] = useState(false);

  // Totais e estatísticas consolidadas estritamente de medições reais (não inclui previsões)
  const stats = useMemo(() => {
    let volumeTotal = 0;
    let maiorPico = 0;
    const diasComChuvaSet = new Set<string>();
    const datasChuvaVolumeMap = new Map<string, number>();

    registrosPluv.forEach(r => {
      const v = Number(r.volumeMm) || 0;
      volumeTotal += v;
      if (v > maiorPico) maiorPico = v;
      if (v > 0 && r.data) {
        diasComChuvaSet.add(r.data);
        datasChuvaVolumeMap.set(r.data, (datasChuvaVolumeMap.get(r.data) || 0) + v);
      }
    });

    // Goteiras associadas a dias de chuva real mapeada
    const goteirasEmDiasDeChuva = recordsGoteiras.filter(g => {
      const dt = g.dataVerificacao || g.dataSolicitacao;
      return dt && diasComChuvaSet.has(dt);
    }).length;

    // Total de goteiras no período
    const totalGoteiras = recordsGoteiras.length;
    const goteirasReparadas = recordsGoteiras.filter(g => g.status === 'Concluído').length;

    return {
      totalMedicoes: registrosPluv.length,
      volumeTotalMm: Number(volumeTotal.toFixed(1)),
      diasComChuva: diasComChuvaSet.size,
      maiorPicoMm: Number(maiorPico.toFixed(1)),
      mediaPorDiaChuvoso: diasComChuvaSet.size > 0 ? Number((volumeTotal / diasComChuvaSet.size).toFixed(1)) : 0,
      goteirasEmDiasDeChuva,
      totalGoteiras,
      goteirasReparadas
    };
  }, [registrosPluv, recordsGoteiras]);

  const dataHoje = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });
  const horaHoje = new Date().toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit'
  });

  const handlePrint = () => {
    window.print();
  };

  const handleExportExcel = () => {
    try {
      const rows = registrosPluv.map((r, idx) => ({
        'Nº': idx + 1,
        'Data': r.data || '-',
        'Hora': r.hora || '-',
        'Precipitação Real (mm)': Number(r.volumeMm) || 0,
        'Duração Estimada (h)': r.duracaoHoras || '-',
        'Intensidade': r.intensidade || 'Moderada',
        'Responsável': r.responsavel || 'Operador',
        'Origem / Unidade': r.unidade || 'Pluviômetro Físico Local',
        'Observações': r.observacoes || '-'
      }));

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);

      ws['!cols'] = [
        { wch: 6 },
        { wch: 14 },
        { wch: 10 },
        { wch: 22 },
        { wch: 20 },
        { wch: 16 },
        { wch: 20 },
        { wch: 22 },
        { wch: 35 }
      ];

      XLSX.utils.book_append_sheet(wb, ws, 'Medições Pluviométricas');
      XLSX.writeFile(wb, `CAPRI_NEXUS_Relatorio_Pluviometrico_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (err) {
      console.error('Erro ao exportar planilha:', err);
    }
  };

  const handleCopyEmailSummary = () => {
    const lines = [
      `*RELATÓRIO PLUVIOMÉTRICO E CLIMÁTICO EXECUTIVO*`,
      `Sistema CAPRI NEXUS | Emissão: ${dataHoje} às ${horaHoje}`,
      `Filtro/Escopo: ${filtroMesAnoDescricao}`,
      `--------------------------------------------------`,
      `*CONSOLIDAÇÃO DE MEDIÇÕES REAIS (PLUVIÔMETRO FÍSICO):*`,
      `• Total de Apontamentos Realizados: ${stats.totalMedicoes}`,
      `• Precipitação Acumulada no Período: ${stats.volumeTotalMm} mm`,
      `• Dias com Chuva Confirmada: ${stats.diasComChuva} dia(s)`,
      `• Maior Pico Pluviométrico Registrado: ${stats.maiorPicoMm} mm`,
      `• Média em Dias com Chuva: ${stats.mediaPorDiaChuvoso} mm/dia`,
      `• Goteiras Registradas em Dias Chuvosos: ${stats.goteirasEmDiasDeChuva}`,
      `• Total de Ocorrências no Período: ${stats.totalGoteiras} (${stats.goteirasReparadas} reparadas)`,
      `--------------------------------------------------`,
      `Nota Metodológica: Valores consolidados de medições físicas reais. Previsões não são computadas nos totais acumulados.`,
      `Acesse o painel completo em https://caprinexus.web.app`
    ];

    navigator.clipboard.writeText(lines.join('\n'));
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 3000);
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-4 bg-slate-950/85 backdrop-blur-sm animate-fade-in print:p-0 print:bg-white print:static print:z-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div 
        className="relative w-full max-w-5xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-none shadow-2xl overflow-hidden flex flex-col max-h-[92vh] print:max-h-none print:border-none print:shadow-none print:rounded-none print:w-full print:bg-white text-slate-800 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Barra de Ações Superior (Oculta na impressão) */}
        <div className="p-4 bg-slate-100 dark:bg-slate-850 border-b border-slate-300 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 shrink-0 print:hidden">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-600 text-white rounded-none">
              <Droplets size={18} />
            </div>
            <div>
              <h3 className="font-black text-sm text-slate-900 dark:text-white uppercase tracking-tight">
                Relatório de Pluviometria e Monitoramento de Clima
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pré-visualização executiva com consolidação de medições reais de precipitação e correlação com telhados
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyEmailSummary}
              className="px-3 py-1.5 rounded-none bg-slate-200 dark:bg-slate-750 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
              title="Copiar resumo textual para colar no corpo do e-mail"
            >
              {copiedEmail ? (
                <>
                  <Check size={14} className="text-emerald-500" />
                  <span className="text-emerald-600 dark:text-emerald-400 font-black">Copiado!</span>
                </>
              ) : (
                <>
                  <Copy size={14} />
                  <span>Copiar p/ E-mail</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="px-3 py-1.5 rounded-none bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black flex items-center gap-1.5 transition shadow-xs cursor-pointer"
              title="Exportar planilha formatada em Excel (.xlsx)"
            >
              <FileSpreadsheet size={15} />
              <span>Exportar Excel</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-1.5 rounded-none bg-blue-600 hover:bg-blue-700 text-white text-xs font-black flex items-center gap-1.5 transition shadow-xs cursor-pointer"
              title="Imprimir ou Salvar como PDF"
            >
              <Printer size={15} />
              <span>Imprimir / Salvar PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-none text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-750 transition cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Conteúdo Imprimível do Relatório */}
        <div className="p-6 sm:p-8 overflow-y-auto space-y-6 print:p-0 print:overflow-visible print:space-y-4 print:text-black">
          
          {/* Cabeçalho Corporativo Oficial */}
          <div className="border-b-2 border-slate-900 dark:border-blue-500/50 pb-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 print:border-black">
            <div>
              <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400 font-black text-xs uppercase tracking-widest print:text-black">
                <Building2 size={16} />
                <span>CAPRI NEXUS — ESTAÇÃO PLUVIOMÉTRICA & PROTEÇÃO INDUSTRIAL</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1 uppercase tracking-tight print:text-black">
                Relatório Oficial de Medições Pluviométricas
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 print:text-slate-600">
                Filtro Aplicado: <strong className="text-slate-800 dark:text-slate-200 print:text-black">{filtroMesAnoDescricao}</strong>
              </p>
            </div>

            <div className="text-left sm:text-right shrink-0">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300 print:text-black">
                Data de Emissão: {dataHoje}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-600">
                Horário: {horaHoje}
              </div>
              <div className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-none bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 text-[10px] font-bold border border-blue-300 dark:border-blue-800 print:border-black print:text-black print:bg-transparent">
                <ShieldCheck size={11} />
                <span>Medições Físicas Reais Homologadas</span>
              </div>
            </div>
          </div>

          {/* Painel Executivo de Indicadores (Dashboard) */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3 print:text-black">
              1. Resumo Executivo e Indicadores Pluviométricos
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 print:grid-cols-5 print:gap-2">
              <div className="p-3.5 rounded-none bg-slate-50 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700 print:border-slate-300 print:bg-slate-50">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 print:text-slate-700">Acumulado Total</span>
                <div className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-0.5 print:text-black">
                  {stats.volumeTotalMm} <span className="text-xs font-bold text-slate-500">mm</span>
                </div>
                <span className="text-[10px] text-slate-400 print:text-slate-600">Volume no período</span>
              </div>

              <div className="p-3.5 rounded-none bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/50 print:border-slate-300 print:bg-slate-50">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400 print:text-slate-700">Dias Chuvosos</span>
                <div className="text-2xl font-black text-blue-700 dark:text-blue-300 mt-0.5 print:text-black">
                  {stats.diasComChuva} <span className="text-xs font-bold text-slate-500">dias</span>
                </div>
                <span className="text-[10px] text-blue-600/80 dark:text-blue-400/80 print:text-slate-600">Dias com chuva &gt; 0 mm</span>
              </div>

              <div className="p-3.5 rounded-none bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 print:border-slate-300 print:bg-slate-50">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 print:text-slate-700">Maior Pico</span>
                <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-0.5 print:text-black">
                  {stats.maiorPicoMm} <span className="text-xs font-bold text-slate-500">mm</span>
                </div>
                <span className="text-[10px] text-amber-600/80 dark:text-amber-400/80 print:text-slate-600">Maior volume diário</span>
              </div>

              <div className="p-3.5 rounded-none bg-cyan-50 dark:bg-cyan-950/30 border border-cyan-200 dark:border-cyan-800/50 print:border-slate-300 print:bg-slate-50">
                <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400 print:text-slate-700">Média em Chuva</span>
                <div className="text-2xl font-black text-cyan-600 dark:text-cyan-400 mt-0.5 print:text-black">
                  {stats.mediaPorDiaChuvoso} <span className="text-xs font-bold text-slate-500">mm/dia</span>
                </div>
                <span className="text-[10px] text-cyan-600/80 dark:text-cyan-400/80 print:text-slate-600">Média nos dias com chuva</span>
              </div>

              <div className="p-3.5 rounded-none bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 print:border-slate-300 print:bg-slate-50">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400 print:text-slate-700">Goteiras Notadas</span>
                <div className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-0.5 print:text-black">
                  {stats.goteirasEmDiasDeChuva}
                </div>
                <span className="text-[10px] text-rose-600/80 dark:text-rose-400/80 print:text-slate-600">Em dias com chuva</span>
              </div>
            </div>

            {/* Aviso Metodológico Conforme Requisito */}
            <div className="mt-3 p-3 bg-slate-100 dark:bg-slate-850 rounded-none border border-slate-300 dark:border-slate-700 text-xs flex items-center gap-2 print:border-slate-400">
              <ShieldCheck size={16} className="text-blue-600 shrink-0" />
              <p className="text-[11px] text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
                <strong>Critério Técnico:</strong> Todos os volumes expressos acima referem-se estritamente a <strong>medições reais</strong> registradas pelo pluviômetro físico da unidade. Valores de previsões meteorológicas não foram e não devem ser computados aos acumulados de chuva efetiva.
              </p>
            </div>
          </div>

          {/* Tabela Formatada de Apontamentos */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3 print:text-black">
              2. Listagem de Medições Reais de Chuva ({registrosPluv.length})
            </h4>

            <div className="border border-slate-300 dark:border-slate-700 rounded-none overflow-hidden print:border-black">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-200 dark:bg-slate-800 border-b-2 border-slate-300 dark:border-slate-700 font-bold uppercase text-[10px] tracking-wider text-slate-800 dark:text-slate-200 print:bg-slate-200 print:border-black print:text-black">
                    <th className="p-2.5 text-center w-12 border-r border-slate-300 dark:border-slate-700">#</th>
                    <th className="p-2.5 text-center w-28 border-r border-slate-300 dark:border-slate-700">Data</th>
                    <th className="p-2.5 text-center w-20 border-r border-slate-300 dark:border-slate-700">Hora</th>
                    <th className="p-2.5 text-center w-28 border-r border-slate-300 dark:border-slate-700">Chuva (mm)</th>
                    <th className="p-2.5 text-center w-24 border-r border-slate-300 dark:border-slate-700">Duração</th>
                    <th className="p-2.5 text-center w-28 border-r border-slate-300 dark:border-slate-700">Intensidade</th>
                    <th className="p-2.5 text-center w-36 border-r border-slate-300 dark:border-slate-700">Responsável</th>
                    <th className="p-2.5">Observações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 print:divide-slate-300">
                  {registrosPluv.map((r, idx) => (
                    <tr key={r.id || idx} className="hover:bg-slate-50 dark:hover:bg-slate-850/50 print:hover:bg-transparent">
                      <td className="p-2 text-center font-mono font-bold text-slate-500 border-r border-slate-300 dark:border-slate-800">
                        {idx + 1}
                      </td>
                      <td className="p-2 text-center font-bold text-slate-900 dark:text-white print:text-black border-r border-slate-300 dark:border-slate-800">
                        {r.data}
                      </td>
                      <td className="p-2 text-center font-mono text-slate-600 dark:text-slate-400 print:text-black border-r border-slate-300 dark:border-slate-800">
                        {r.hora || '08:00'}
                      </td>
                      <td className="p-2 text-center font-mono font-black text-blue-600 dark:text-blue-400 print:text-black border-r border-slate-300 dark:border-slate-800">
                        {r.volumeMm} mm
                      </td>
                      <td className="p-2 text-center text-slate-700 dark:text-slate-300 print:text-black border-r border-slate-300 dark:border-slate-800">
                        {r.duracaoHoras ? `${r.duracaoHoras}h` : '—'}
                      </td>
                      <td className="p-2 text-center border-r border-slate-300 dark:border-slate-800">
                        <span className="inline-block px-2 py-0.5 rounded-none text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800 print:border-black print:text-black print:bg-transparent">
                          {r.intensidade || 'Moderada'}
                        </span>
                      </td>
                      <td className="p-2 text-center text-slate-700 dark:text-slate-300 print:text-black truncate max-w-[140px] border-r border-slate-300 dark:border-slate-800">
                        {r.responsavel || 'Operador'}
                      </td>
                      <td className="p-2 text-slate-500 dark:text-slate-400 text-[11px] print:text-black">
                        {r.observacoes || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Rodapé Corporativo Oficial */}
          <div className="pt-4 border-t border-slate-300 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 gap-2 print:border-black print:text-black">
            <span>Relatório gerado a partir de medições reais de pluviometria física — CAPRI NEXUS</span>
            <span>Uso interno autorizado para equipes de Engenharia, Operações e Manutenção</span>
          </div>
        </div>
      </div>
    </div>
  );
};
