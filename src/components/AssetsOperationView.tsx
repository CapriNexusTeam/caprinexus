import React from 'react';
import { Card } from './ui';
import { Building, Sparkles } from 'lucide-react';

const AssetsOperationView: React.FC = () => {
  return (
    <div className="p-3 sm:p-5 lg:p-7 space-y-6 max-w-[1600px] mx-auto min-h-screen text-slate-800 dark:text-slate-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 uppercase tracking-wider">
              Operações
            </span>
            <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40 flex items-center gap-1">
              <Sparkles size={11} /> Pronto para Desenvolvimento
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 mt-1">
            <Building size={26} className="text-slate-500 dark:text-slate-400" />
            Gestão de Ativos
          </h1>
        </div>
      </div>

      {/* Clean Placeholder Canvas */}
      <Card className="p-8 sm:p-12 flex flex-col items-center justify-center text-center rounded-xl border-dashed border-2 border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 min-h-[360px]">
        <div className="w-16 h-16 rounded-2xl bg-white dark:bg-slate-800 shadow-sm border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-center text-slate-600 dark:text-slate-300 mb-4">
          <Building size={32} />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mb-2">
          Módulo de Ativos
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mb-6">
          Cadastro de máquinas, setores, histórico de intervenções e dados técnicos de equipamentos foram resetados e estão prontos para nova modelagem.
        </p>
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          Ambiente estrutural ativo • Layout e rotas preservados
        </div>
      </Card>
    </div>
  );
};

export default AssetsOperationView;
