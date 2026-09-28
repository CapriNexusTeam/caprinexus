import React, { useState } from 'react';
import {
  Mail,
  Copy,
  Check,
  Send,
  Sparkles,
  Calendar,
  DollarSign,
  ChevronLeft,
  ChevronRight,
  FileText,
  UserCheck
} from 'lucide-react';
import { CargoMovementRecord, ServicePriceItem, WeeklyCalculationResult } from '../types';
import {
  formatCurrency,
  formatDateBr,
  getWeekDaysRange,
  calculateWeeklyResult,
  generateWeeklyEmailText
} from '../utils';
import { CURRENT_GUARANTEED_DAILY_RATE, CURRENT_YEAR } from '../mockData';

interface MovimentacaoEmailTabProps {
  records: CargoMovementRecord[];
  priceTable: ServicePriceItem[];
  guaranteedDailyRate: number;
}

export const MovimentacaoEmailTab: React.FC<MovimentacaoEmailTabProps> = ({
  records,
  priceTable,
  guaranteedDailyRate
}) => {
  const [referenceDate, setReferenceDate] = useState('2026-08-25');
  const [copied, setCopied] = useState(false);
  const [senderName, setSenderName] = useState('Supervisão de Armazém & Operações');
  const [recipientEmail, setRecipientEmail] = useState('financeiro@capricorniocoffees.com.br; gerencia.operacoes@capricorniocoffees.com.br');

  const weekDays = getWeekDaysRange(referenceDate, false);
  const weeklyResult: WeeklyCalculationResult = calculateWeeklyResult(
    records,
    weekDays,
    guaranteedDailyRate,
    priceTable,
    CURRENT_YEAR as any
  );

  const emailBodyText = generateWeeklyEmailText(weeklyResult, senderName);

  const handleCopy = () => {
    navigator.clipboard.writeText(emailBodyText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleOpenMailClient = () => {
    const subject = encodeURIComponent(`Apuração Semanal Mão de Obra Movimentação (F_060) - ${weeklyResult.weekIdentifier}`);
    const body = encodeURIComponent(emailBodyText);
    window.location.href = `mailto:${recipientEmail}?subject=${subject}&body=${body}`;
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded text-xs font-mono font-bold bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
              E-MAIL • FORMATAÇÃO DE ENVIO
            </span>
            <span className="text-xs text-slate-500">Autorização de Pagamento</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
            <Mail className="text-amber-500" size={20} />
            Comunicação Pronta para Envio ao Financeiro / Diretoria
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Texto gerado automaticamente com resumo dia a dia, produção e complemento de piso salarial.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleCopy}
            className="px-4 py-2 text-xs font-bold rounded-xl bg-slate-900 text-white dark:bg-amber-500 dark:text-slate-950 transition-all flex items-center gap-1.5 shadow-sm hover:opacity-90"
          >
            {copied ? <Check size={16} className="text-emerald-400 dark:text-slate-950" /> : <Copy size={16} />}
            {copied ? 'Copiado para a Área de Transferência!' : 'Copiar Texto'}
          </button>

          <button
            onClick={handleOpenMailClient}
            className="px-4 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors flex items-center gap-1.5"
          >
            <Send size={15} />
            Abrir no E-mail
          </button>
        </div>
      </div>

      {/* Week and Config Bar */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Semana Selecionada para a Mensagem
          </label>
          <input
            type="date"
            value={referenceDate}
            onChange={e => setReferenceDate(e.target.value)}
            className="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            Assinatura / Remetente
          </label>
          <input
            type="text"
            value={senderName}
            onChange={e => setSenderName(e.target.value)}
            className="w-full p-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Email Preview Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-4 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-rose-400 inline-block"></span>
            <span className="w-3 h-3 rounded-full bg-amber-400 inline-block"></span>
            <span className="w-3 h-3 rounded-full bg-emerald-400 inline-block"></span>
            <span className="text-xs font-mono font-bold text-slate-600 dark:text-slate-300 ml-2">
              Assunto: Apuração Semanal Mão de Obra Movimentação (F_060) - {weeklyResult.weekIdentifier}
            </span>
          </div>
          <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400">
            Total: {formatCurrency(weeklyResult.totalGeneralWeekly)}
          </span>
        </div>

        <div className="p-6 font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50/50 dark:bg-slate-950/40 whitespace-pre-wrap select-all">
          {emailBodyText}
        </div>
      </div>
    </div>
  );
};
