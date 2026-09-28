import React from 'react';
import {
  History,
  ShieldCheck,
  FileCheck,
  AlertCircle,
  Clock,
  UserCheck
} from 'lucide-react';
import { DocumentRevisionF057 } from '../types';

interface ControleRevisaoTabProps {
  revisions: DocumentRevisionF057[];
}

export const ControleRevisaoTab: React.FC<ControleRevisaoTabProps> = ({ revisions }) => {
  return (
    <div className="space-y-6">
      {/* Header Info */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded text-xs font-mono font-black bg-amber-500 text-slate-950 shadow-xs">
            F_057
          </span>
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Sistema de Gestão da Qualidade (SGQ) • Capricornio Coffees
          </span>
        </div>
        <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-1 flex items-center gap-2">
          <History className="text-amber-500" size={20} />
          Controle de Revisões — Histórico de Versões do Documento F_057
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
          Rastreabilidade e governança documental de alterações do Livro de Controle de Movimentação de Café de Terceiros.
        </p>
      </div>

      {/* Note about code reconciliation */}
      <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3">
        <AlertCircle size={18} className="text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
          <p className="font-bold">
            Nota de Padronização SGQ (F_057 vs F_060):
          </p>
          <p className="mt-1 text-slate-600 dark:text-slate-300">
            A planilha original continha uma divergência de cabeçalho na aba de revisão herdada de template anterior. No sistema integrado, o código foi unificado e consolidado oficialmente como <strong>F_057</strong> (Livro de Controle de Movimentação de Café de Terceiros), enquanto a série <strong>F_060</strong> é reservada exclusivamente para a Movimentação de Carga & Diaristas.
          </p>
        </div>
      </div>

      {/* Revisions Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="text-emerald-500" size={16} />
            Histórico Oficial de Versões Registradas
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
                <th className="p-3 font-bold w-20 text-center">Revisão</th>
                <th className="p-3 font-bold w-28 whitespace-nowrap">Data</th>
                <th className="p-3 font-bold w-48 whitespace-nowrap">Item Alterado</th>
                <th className="p-3 font-bold">Descrição Detalhada da Modificação</th>
                <th className="p-3 font-bold w-52 whitespace-nowrap">Responsável / Aprovação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {revisions.map((rev, index) => (
                <tr key={index} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <td className="p-3 text-center">
                    <span className="px-2 py-0.5 rounded text-[11px] font-mono font-black bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300">
                      {rev.rev}
                    </span>
                  </td>
                  <td className="p-3 font-mono font-medium text-slate-700 dark:text-slate-300">
                    {rev.date}
                  </td>
                  <td className="p-3 font-bold text-slate-900 dark:text-white">
                    {rev.item}
                  </td>
                  <td className="p-3 text-slate-600 dark:text-slate-400 leading-relaxed">
                    {rev.description}
                  </td>
                  <td className="p-3 text-slate-700 dark:text-slate-300 font-medium">
                    <div className="flex items-center gap-1.5">
                      <UserCheck size={14} className="text-emerald-500 shrink-0" />
                      <span>{rev.responsible}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
