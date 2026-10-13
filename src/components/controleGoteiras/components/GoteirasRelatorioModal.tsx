// src/components/controleGoteiras/components/GoteirasRelatorioModal.tsx
// Modal Executivo de Relatório de Goteiras formatado para Impressão (PDF), Envio por E-mail e Apresentação

import React, { useMemo, useState } from 'react';
import { 
  X, 
  Printer, 
  Mail, 
  Copy, 
  Check, 
  CloudRain, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  MapPin, 
  FileText,
  Calendar,
  Building2,
  ShieldCheck,
  FileSpreadsheet
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { GoteiraRecord } from '../types';

interface GoteirasRelatorioModalProps {
  isOpen: boolean;
  onClose: () => void;
  records: GoteiraRecord[];
  activeFilterSummary?: string;
}

export const GoteirasRelatorioModal: React.FC<GoteirasRelatorioModalProps> = ({
  isOpen,
  onClose,
  records,
  activeFilterSummary = 'Todos os Registros'
}) => {
  const [copiedEmail, setCopiedEmail] = useState(false);

  // Helper para formatar ID limpo (número simples)
  const formatId = (id: string | undefined): string => {
    if (!id) return '';
    const match = id.replace(/\D/g, '');
    return match ? String(parseInt(match, 10)) : id;
  };

  // Estatísticas do Dashboard para o cabeçalho executivo
  const stats = useMemo(() => {
    const total = records.length;
    const concluidas = records.filter(r => r.status === 'Concluído').length;
    const emAndamento = records.filter(r => r.status === 'Em Andamento').length;
    const pendentes = records.filter(r => r.status === 'Pendente').length;
    const urgentes = records.filter(r => r.prioridade === 'Urgente' || r.prioridade === 'Alta').length;
    const taxaResolucao = total > 0 ? Math.round((concluidas / total) * 100) : 0;

    // Ruas mais afetadas
    const ruasMap: Record<string, number> = {};
    records.forEach(r => {
      const rua = r.localRua?.trim() || 'Não Especificado';
      ruasMap[rua] = (ruasMap[rua] || 0) + 1;
    });
    const topRuas = Object.entries(ruasMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    return {
      total,
      concluidas,
      emAndamento,
      pendentes,
      urgentes,
      taxaResolucao,
      topRuas
    };
  }, [records]);

  // Data atual formatada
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
      const rows = records.map((r, idx) => ({
        'Nº': idx + 1,
        'ID': formatId(r.id),
        'Local / Rua': r.localRua || '-',
        'Nº Terça': r.numeroTerca || '-',
        'Quadrado / Posição': r.quadradoPosicao || '-',
        'Status': r.status,
        'Prioridade': r.prioridade,
        'Data Verificação': r.dataVerificacao || '-',
        'Data Manutenção': r.dataManutencao || '-',
        'Técnicos': (r.tecnicos || []).join(', ') || '-',
        'Observações': r.observacoes || '-'
      }));

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows);

      ws['!cols'] = [
        { wch: 6 },
        { wch: 10 },
        { wch: 22 },
        { wch: 12 },
        { wch: 18 },
        { wch: 16 },
        { wch: 14 },
        { wch: 16 },
        { wch: 16 },
        { wch: 24 },
        { wch: 35 }
      ];

      XLSX.utils.book_append_sheet(wb, ws, 'Relatório de Goteiras');
      XLSX.writeFile(wb, `CAPRI_NEXUS_Relatorio_Goteiras_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (err) {
      console.error('Erro ao exportar Excel:', err);
    }
  };

  const handleCopyEmailSummary = () => {
    const lines = [
      `*RELATÓRIO EXECUTIVO - CONTROLE DE GOTEIRAS E TELHADOS*`,
      `Sistema CAPRI NEXUS | Emissão: ${dataHoje} às ${horaHoje}`,
      `Escopo: ${activeFilterSummary}`,
      `--------------------------------------------------`,
      `*RESUMO DOS INDICADORES:*`,
      `• Total de Ocorrências: ${stats.total}`,
      `• Concluídas / Reparadas: ${stats.concluidas} (${stats.taxaResolucao}%)`,
      `• Em Andamento: ${stats.emAndamento}`,
      `• Pendentes de Manutenção: ${stats.pendentes}`,
      `• Prioridade Alta/Urgente: ${stats.urgentes}`,
      ``,
      `*PRINCIPAIS LOCAIS COM INCIDÊNCIA:*`,
      ...stats.topRuas.map(([rua, qtd]) => `• ${rua}: ${qtd} goteira(s)`),
      `--------------------------------------------------`,
      `Para detalhes completos, consulte o painel oficial em https://caprinexus.web.app`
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
        <div className="p-4 bg-slate-100 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0 print:hidden">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-cyan-700 text-white rounded-none">
              <FileText size={18} />
            </div>
            <div>
              <h3 className="font-black text-sm text-slate-900 dark:text-white uppercase tracking-tight">
                Relatório Executivo de Goteiras e Telhado
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pré-visualização executiva com consolidação de ocorrências mapeadas e indicadores de resolução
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
              className="px-4 py-1.5 rounded-none bg-cyan-700 hover:bg-cyan-800 text-white text-xs font-black flex items-center gap-1.5 transition shadow-xs cursor-pointer"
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
          <div className="border-b-2 border-slate-900 dark:border-cyan-500/50 pb-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 print:border-black">
            <div>
              <div className="flex items-center gap-2 text-cyan-600 dark:text-cyan-400 font-black text-xs uppercase tracking-widest print:text-black">
                <Building2 size={16} />
                <span>CAPRI NEXUS — SISTEMA DE GESTÃO E MANUTENÇÃO</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1 uppercase tracking-tight print:text-black">
                Relatório de Controle de Goteiras e Telhados
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 print:text-slate-600">
                Filtro Aplicado: <strong className="text-slate-800 dark:text-slate-200 print:text-black">{activeFilterSummary}</strong>
              </p>
            </div>

            <div className="text-left sm:text-right shrink-0">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300 print:text-black">
                Data: {dataHoje}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 print:text-slate-600">
                Horário de Emissão: {horaHoje}
              </div>
              <div className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-cyan-100 dark:bg-cyan-950/60 text-cyan-800 dark:text-cyan-300 text-[10px] font-bold border border-cyan-300 dark:border-cyan-800 print:border-black print:text-black print:bg-transparent">
                <ShieldCheck size={11} />
                <span>Documento Oficial de Engenharia</span>
              </div>
            </div>
          </div>

          {/* Painel Executivo de Indicadores (Dashboard) */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3 print:text-black">
              1. Resumo Executivo e Indicadores do Telhado
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 print:grid-cols-5 print:gap-2">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 print:border-slate-300 print:bg-slate-50">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 print:text-slate-700">Total Analisado</span>
                <div className="text-2xl font-black text-slate-900 dark:text-white mt-0.5 print:text-black">
                  {stats.total}
                </div>
                <span className="text-[10px] text-slate-400 print:text-slate-600">Pontos mapeados</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 print:border-slate-300 print:bg-slate-50">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 print:text-slate-700">Reparadas</span>
                <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5 print:text-black">
                  {stats.concluidas}
                </div>
                <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 print:text-slate-600">{stats.taxaResolucao}% resolvidas</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/50 print:border-slate-300 print:bg-slate-50">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400 print:text-slate-700">Em Manutenção</span>
                <div className="text-2xl font-black text-blue-600 dark:text-blue-400 mt-0.5 print:text-black">
                  {stats.emAndamento}
                </div>
                <span className="text-[10px] text-blue-600/80 dark:text-blue-400/80 print:text-slate-600">Trabalho ativo</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 print:border-slate-300 print:bg-slate-50">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 print:text-slate-700">Pendentes</span>
                <div className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-0.5 print:text-black">
                  {stats.pendentes}
                </div>
                <span className="text-[10px] text-amber-600/80 dark:text-amber-400/80 print:text-slate-600">Aguardando reparo</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 print:border-slate-300 print:bg-slate-50">
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400 print:text-slate-700">Prioritárias</span>
                <div className="text-2xl font-black text-rose-600 dark:text-rose-400 mt-0.5 print:text-black">
                  {stats.urgentes}
                </div>
                <span className="text-[10px] text-rose-600/80 dark:text-rose-400/80 print:text-slate-600">Urgentes / Altas</span>
              </div>
            </div>

            {/* Destaque de Locais Mais Críticos */}
            {stats.topRuas.length > 0 && (
              <div className="mt-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-800 text-xs flex flex-wrap items-center gap-4 print:border-slate-300">
                <span className="font-bold text-slate-700 dark:text-slate-300 print:text-black">
                  Locais com Maior Incidência:
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {stats.topRuas.map(([rua, qtd]) => (
                    <span 
                      key={rua}
                      className="px-2.5 py-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold print:border-slate-400 print:text-black"
                    >
                      {rua}: <strong>{qtd}</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Tabela Formatada de Goteiras */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3 print:text-black">
              2. Listagem Analítica de Ocorrências Mapeadas ({records.length})
            </h4>

            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden print:border-black">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 font-bold uppercase text-[10px] tracking-wider text-slate-700 dark:text-slate-300 print:bg-slate-200 print:border-black print:text-black">
                    <th className="p-2.5 text-center w-12">ID</th>
                    <th className="p-2.5">Local / Rua</th>
                    <th className="p-2.5 text-center w-16">Terça</th>
                    <th className="p-2.5">Posição / Quadrado</th>
                    <th className="p-2.5 text-center w-24">Status</th>
                    <th className="p-2.5 text-center w-20">Prioridade</th>
                    <th className="p-2.5 text-center w-24">Verificação</th>
                    <th className="p-2.5 text-center w-24">Manutenção</th>
                    <th className="p-2.5">Técnicos</th>
                    <th className="p-2.5">Observações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 print:divide-slate-300">
                  {records.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-850/50 print:hover:bg-transparent">
                      <td className="p-2 text-center font-mono font-black text-cyan-700 dark:text-cyan-400 print:text-black">
                        {formatId(r.id)}
                      </td>
                      <td className="p-2 font-bold text-slate-900 dark:text-white print:text-black">
                        {r.localRua}
                      </td>
                      <td className="p-2 text-center font-semibold text-slate-700 dark:text-slate-300 print:text-black">
                        {r.numeroTerca || '-'}
                      </td>
                      <td className="p-2 text-slate-600 dark:text-slate-400 print:text-black">
                        {r.quadradoPosicao || '-'}
                      </td>
                      <td className="p-2 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          r.status === 'Concluído'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : r.status === 'Em Andamento'
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        } print:border print:border-black print:text-black print:bg-transparent`}>
                          {r.status}
                        </span>
                      </td>
                      <td className="p-2 text-center font-semibold text-[10px] text-slate-700 dark:text-slate-300 print:text-black">
                        {r.prioridade}
                      </td>
                      <td className="p-2 text-center text-slate-600 dark:text-slate-400 print:text-black">
                        {r.dataVerificacao || '-'}
                      </td>
                      <td className="p-2 text-center text-slate-600 dark:text-slate-400 print:text-black">
                        {r.dataManutencao || '-'}
                      </td>
                      <td className="p-2 text-slate-600 dark:text-slate-400 print:text-black truncate max-w-[120px]">
                        {(r.tecnicos || []).join(', ') || '-'}
                      </td>
                      <td className="p-2 text-slate-500 dark:text-slate-400 text-[11px] print:text-black">
                        {r.observacoes || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Rodapé Corporativo Oficial */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 gap-2 print:border-black print:text-black">
            <span>Relatório extraído da base de dados oficial do telhado industrial — CAPRI NEXUS</span>
            <span>Documento confidencial para uso interno da equipe de Engenharia e Operações</span>
          </div>
        </div>
      </div>
    </div>
  );
};
