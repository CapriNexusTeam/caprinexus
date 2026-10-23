import React, { useState } from 'react';
import {
  Sliders,
  Save,
  RotateCcw,
  Download,
  Upload,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  Building2,
  DollarSign
} from 'lucide-react';
import { CompanyPolicy } from '../types/rdv';
import { StorageService } from '../services/storage';
import { useToast } from '../components/Toast';
import { ConfirmModal } from '../components/ConfirmModal';

interface SettingsViewProps {
  onDataReset: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onDataReset }) => {
  const { toast } = useToast();
  const [policy, setPolicy] = useState<CompanyPolicy>(StorageService.getPolicy());
  const [showConfirmReset, setShowConfirmReset] = useState(false);

  const handleSavePolicy = (e: React.FormEvent) => {
    e.preventDefault();
    StorageService.savePolicy(policy);
    toast({
      type: 'success',
      title: 'Políticas atualizadas!',
      description: 'As novas regras de compliance e tarifas foram salvas com sucesso.'
    });
  };

  const handleExportBackup = () => {
    const json = StorageService.exportBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_rdv_sistema_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({
      type: 'success',
      title: 'Backup exportado',
      description: 'Arquivo JSON baixado com sucesso.'
    });
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const content = reader.result as string;
      const ok = StorageService.importBackupJson(content);
      if (ok) {
        onDataReset();
        toast({
          type: 'success',
          title: 'Dados importados com sucesso!',
          description: 'O banco de relatórios e despesas foi atualizado.'
        });
      } else {
        toast({
          type: 'error',
          title: 'Erro na importação',
          description: 'Arquivo JSON inválido ou formato incompatível.'
        });
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmReset = () => {
    StorageService.resetAllData();
    setPolicy(StorageService.getPolicy());
    setShowConfirmReset(false);
    onDataReset();
    toast({
      type: 'success',
      title: 'Dados restaurados!',
      description: 'Os dados foram redefinidos para os exemplos padrão corporativos.'
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in max-w-4xl">
      {/* Formulário de Políticas Corporativas */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-6">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Sliders className="w-5 h-5 text-rose-500" />
            Políticas Corporativas de Despesas e Diárias
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Defina tetos orçamentários, regras fiscais e parâmetros de cálculo para compliance e auditoria
          </p>
        </div>

        <form onSubmit={handleSavePolicy} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Teto Diário para Refeição / Alimentação (R$)
              </label>
              <div className="relative">
                <span className="text-xs font-bold text-slate-400 dark:text-slate-500 absolute left-3 top-2.5">R$</span>
                <input
                  type="number"
                  step="0.01"
                  value={policy.maxDailyMeal}
                  onChange={e =>
                    setPolicy({ ...policy, maxDailyMeal: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full text-sm font-bold pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                Valores acima deste teto exigem justificativa formal do colaborador
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Teto Diário de Hospedagem / Hotel (R$)
              </label>
              <div className="relative">
                <span className="text-xs font-bold text-slate-400 dark:text-slate-500 absolute left-3 top-2.5">R$</span>
                <input
                  type="number"
                  step="0.01"
                  value={policy.maxHotelDaily}
                  onChange={e =>
                    setPolicy({ ...policy, maxHotelDaily: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full text-sm font-bold pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                Limite padrão para quartos individuais padrão standard
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Tarifa Padrão de Reembolso por Km Rodado (R$)
              </label>
              <div className="relative">
                <span className="text-xs font-bold text-slate-400 dark:text-slate-500 absolute left-3 top-2.5">R$</span>
                <input
                  type="number"
                  step="0.01"
                  value={policy.ratePerKm}
                  onChange={e =>
                    setPolicy({ ...policy, ratePerKm: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full text-sm font-bold pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                Cobre combustível, desgaste mecânico e seguro do veículo do colaborador
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Exigir Documento Fiscal Oficial (NFC-e / NF-e) acima de (R$)
              </label>
              <div className="relative">
                <span className="text-xs font-bold text-slate-400 dark:text-slate-500 absolute left-3 top-2.5">R$</span>
                <input
                  type="number"
                  step="0.01"
                  value={policy.requireFiscalDocAbove}
                  onChange={e =>
                    setPolicy({
                      ...policy,
                      requireFiscalDocAbove: parseFloat(e.target.value) || 0
                    })
                  }
                  className="w-full text-sm font-bold pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                />
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block">
                Despesas acima deste valor sem chave de acesso ou CNPJ serão glosadas
              </span>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase tracking-wider shadow-xs transition-colors cursor-pointer active:scale-95"
            >
              <Save className="w-4 h-4" /> Salvar Parâmetros
            </button>
          </div>
        </form>
      </div>

      {/* Gerenciamento de Dados e Backup */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Gerenciamento de Dados e Backup
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Exportação de segurança, importação de arquivo JSON ou restauração dos dados modelo
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            onClick={handleExportBackup}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-2xs transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-rose-500" /> Exportar Backup JSON
          </button>

          <label className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-750 text-slate-700 dark:text-slate-200 text-xs font-bold shadow-2xs transition-colors cursor-pointer">
            <Upload className="w-4 h-4 text-rose-500" /> Importar Backup JSON
            <input type="file" accept=".json" onChange={handleImportBackup} className="hidden" />
          </label>

          <button
            onClick={() => setShowConfirmReset(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 border border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300 text-xs font-bold transition-colors cursor-pointer ml-auto"
          >
            <RotateCcw className="w-4 h-4 text-rose-500" /> Restaurar Dados de Exemplo
          </button>
        </div>
      </div>

      {/* Modal de Confirmação para Restaurar Dados */}
      <ConfirmModal
        isOpen={showConfirmReset}
        title="Restaurar Dados Padrão?"
        message="Esta ação substituirá os relatórios e despesas atuais pelos relatórios modelo corporativos. Tem certeza?"
        confirmLabel="Sim, Restaurar"
        isDestructive={true}
        onConfirm={handleConfirmReset}
        onCancel={() => setShowConfirmReset(false)}
      />
    </div>
  );
};
