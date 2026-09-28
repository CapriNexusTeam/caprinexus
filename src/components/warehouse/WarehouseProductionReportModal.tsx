import React, { useRef, useState } from 'react';
import { ProductionEntry } from '../../types';
import { timeToHours, hoursToTime } from '../../services/warehouseData';
import { 
  Printer, 
  Copy, 
  Download, 
  FileText, 
  CheckCircle2, 
  X, 
  Building2, 
  Calendar, 
  Clock, 
  Gauge, 
  ShieldCheck,
  Share2,
  Sparkles
} from 'lucide-react';

interface WarehouseProductionReportModalProps {
  isOpen: boolean;
  entries: ProductionEntry[];
  selectedDate: string;
  jornadaTotal?: string;
  onClose: () => void;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

export const WarehouseProductionReportModal: React.FC<WarehouseProductionReportModalProps> = ({
  isOpen,
  entries,
  selectedDate,
  jornadaTotal = '08:52',
  onClose,
  addNotification,
}) => {
  if (!isOpen) return null;

  const reportRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);

  // Filter entries for the selected day
  const dailyEntries = entries.filter(e => e.data === selectedDate);

  // Aggregated calculations
  const totalSacas = dailyEntries.reduce((sum, e) => sum + (e.qtddSacas || 0), 0);
  const totalHorasProdDec = dailyEntries.reduce((sum, e) => sum + timeToHours(e.horasProducao || '00:00'), 0);
  const totalHorasParadaDec = dailyEntries.reduce((sum, e) => sum + timeToHours(e.horasSemProducao || '00:00'), 0);
  const totalColabs = dailyEntries.reduce((sum, e) => sum + (e.numColab || 0), 0);

  const cadenciaMedia = totalHorasProdDec > 0 ? Math.round(totalSacas / totalHorasProdDec) : 0;
  const oeeDisponibilidade = (totalHorasProdDec + totalHorasParadaDec) > 0 
    ? Math.round((totalHorasProdDec / (totalHorasProdDec + totalHorasParadaDec)) * 100) 
    : 100;

  // Print function
  const handlePrint = () => {
    window.print();
  };

  // Copy formatted text for WhatsApp/Email
  const handleCopyText = () => {
    const lines = [
      `📋 *ESPELHO DE PRODUÇÃO DIÁRIO - BOLETIM OFICIAL*`,
      `📅 *Data:* ${selectedDate.split('-').reverse().join('/')} | *Jornada:* ${jornadaTotal}`,
      `🏭 *Total de Sacas:* ${totalSacas.toLocaleString('pt-BR')} sc`,
      `⏱️ *Tempo Produtivo:* ${hoursToTime(totalHorasProdDec)} | *Paradas:* ${hoursToTime(totalHorasParadaDec)}`,
      `⚡ *Cadência Média:* ${cadenciaMedia} sc/h | *Disponibilidade:* ${oeeDisponibilidade}%`,
      ``,
      `*DETALHAMENTO POR LOTE / ATIVIDADE:*`,
      ...dailyEntries.map((e, idx) => 
        `${idx + 1}. [${e.numGuia}] *${e.atividade}*: ${e.qtddSacas.toLocaleString('pt-BR')} sc (${e.horasProducao}) ${e.motivoParada ? `⚠️ Parada: ${e.motivoParada}` : ''}`
      ),
      ``,
      `_Emitido via Sistema Integrado de Armazém de Café_`
    ];

    navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    addNotification?.('Resumo do Boletim copiado para a área de transferência!', 'success');
    setTimeout(() => setCopied(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[95vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800 shrink-0 print:hidden">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <FileText size={20} />
            </div>
            <div>
              <h3 className="text-base font-black uppercase tracking-wide">
                Espelho de Produção Diário & Romaneio Oficial
              </h3>
              <p className="text-xs text-slate-400">
                Documento formatado pronto para impressão, auditoria de certificações e assinatura.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyText}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copied ? <CheckCircle2 size={14} className="text-emerald-400" /> : <Copy size={14} />}
              <span>{copied ? 'Copiado!' : 'Copiar Texto'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-emerald-600/30"
            >
              <Printer size={14} />
              <span>Imprimir / Salvar PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors ml-2"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Printable Document Canvas */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-100 dark:bg-slate-950/60">
          <div 
            ref={reportRef}
            className="bg-white text-slate-900 p-8 sm:p-10 rounded-2xl shadow-xl max-w-4xl mx-auto border border-slate-200 space-y-6 print:shadow-none print:border-none print:p-0"
          >
            
            {/* Report Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b-2 border-slate-900 pb-5 gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center font-black text-xl">
                  ☕
                </div>
                <div>
                  <h1 className="text-xl font-black tracking-tight text-slate-900 uppercase">
                    ARMAZÉNS GERAIS DE CAFÉ
                  </h1>
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                    Boletim Diário de Produção & Rendimento Operacional
                  </p>
                </div>
              </div>

              <div className="text-left sm:text-right font-mono text-xs space-y-0.5">
                <div><strong>Data de Operação:</strong> {selectedDate.split('-').reverse().join('/')}</div>
                <div><strong>Jornada Padrão:</strong> {jornadaTotal}</div>
                <div className="text-emerald-700 font-bold"><strong>Status:</strong> Fechado & Aferido</div>
              </div>
            </div>

            {/* Executive KPIs Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Total de Sacas:</span>
                <span className="text-2xl font-black font-mono text-emerald-700">
                  {totalSacas.toLocaleString('pt-BR')} <span className="text-xs font-bold">sc</span>
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Horas em Produção:</span>
                <span className="text-2xl font-black font-mono text-slate-800">
                  {hoursToTime(totalHorasProdDec)}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Horas Paradas:</span>
                <span className="text-2xl font-black font-mono text-amber-600">
                  {hoursToTime(totalHorasParadaDec)}
                </span>
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-slate-500 block">Cadência Média:</span>
                <span className="text-2xl font-black font-mono text-indigo-700">
                  {cadenciaMedia} <span className="text-xs font-bold">sc/h</span>
                </span>
              </div>
            </div>

            {/* Production Entries Table */}
            <div>
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-700 mb-2">
                Detalhamento dos Lotes Processados
              </h2>
              <table className="w-full text-xs text-left border-collapse border border-slate-300">
                <thead className="bg-slate-200 text-slate-800 uppercase text-[10px] font-black">
                  <tr>
                    <th className="py-2 px-2.5 border border-slate-300">#</th>
                    <th className="py-2 px-2.5 border border-slate-300">Nº Guia / Lote</th>
                    <th className="py-2 px-2.5 border border-slate-300">Atividade / Processo</th>
                    <th className="py-2 px-2.5 border border-slate-300">Setor</th>
                    <th className="py-2 px-2.5 text-right border border-slate-300">Qtdd (Sacas)</th>
                    <th className="py-2 px-2.5 text-center border border-slate-300">H. Prod</th>
                    <th className="py-2 px-2.5 text-center border border-slate-300">H. Parada</th>
                    <th className="py-2 px-2.5 border border-slate-300">Motivo Parada</th>
                    <th className="py-2 px-2.5 border border-slate-300">Cliente / Detalhes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {dailyEntries.map((e, idx) => (
                    <tr key={e.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                      <td className="py-2 px-2.5 font-mono text-slate-500 border border-slate-200 text-center">{idx + 1}</td>
                      <td className="py-2 px-2.5 font-mono font-bold text-slate-900 border border-slate-200">{e.numGuia}</td>
                      <td className="py-2 px-2.5 font-bold text-slate-800 border border-slate-200">{e.atividade}</td>
                      <td className="py-2 px-2.5 text-slate-600 border border-slate-200">{e.setor}</td>
                      <td className="py-2 px-2.5 font-mono font-black text-right text-emerald-800 border border-slate-200">
                        {e.qtddSacas.toLocaleString('pt-BR')}
                      </td>
                      <td className="py-2 px-2.5 font-mono text-center border border-slate-200">{e.horasProducao || '00:00'}</td>
                      <td className="py-2 px-2.5 font-mono text-center text-amber-700 border border-slate-200">{e.horasSemProducao || '00:00'}</td>
                      <td className="py-2 px-2.5 text-[11px] text-slate-600 border border-slate-200">{e.motivoParada || '-'}</td>
                      <td className="py-2 px-2.5 text-[11px] text-slate-600 border border-slate-200">{e.detalhes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Signatures & Certification Stamp Box */}
            <div className="pt-8 border-t-2 border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-8 text-center text-xs">
              <div className="space-y-2">
                <div className="border-b border-slate-400 w-3/4 mx-auto h-8" />
                <span className="font-bold text-slate-800 block">Apontador de Produção / Operador</span>
                <span className="text-[10px] text-slate-400 block font-mono">Assinatura & Matrícula</span>
              </div>

              <div className="space-y-2">
                <div className="border-b border-slate-400 w-3/4 mx-auto h-8" />
                <span className="font-bold text-slate-800 block">Encarregado Geral / Gerente de Armazém</span>
                <span className="text-[10px] text-slate-400 block font-mono">Visto de Validação e Encerramento</span>
              </div>
            </div>

            {/* Certification Footer */}
            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono pt-4 border-t border-slate-100">
              <div className="flex items-center gap-1.5">
                <ShieldCheck size={13} className="text-emerald-600" />
                <span>Rastreabilidade em conformidade com normas ISO 9001 & UTZ/Rainforest Alliance</span>
              </div>
              <div>Gerado em: {new Date().toLocaleString('pt-BR')}</div>
            </div>

          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-100 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs shrink-0 print:hidden">
          <span className="text-slate-500">
            Dica: Para gerar o arquivo digital, utilize <strong>Imprimir</strong> e selecione "Salvar como PDF".
          </span>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-900 text-white font-bold hover:bg-slate-800 transition-colors"
          >
            Fechar
          </button>
        </div>

      </div>
    </div>
  );
};
