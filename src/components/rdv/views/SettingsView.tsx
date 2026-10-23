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
      {/* Policy Form */}
      <div className="bg-[#200a16] rounded-2xl p-6 border border-[#381123] shadow-xs space-y-6">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Sliders className="w-5 h-5 text-[#f4728f]" />
            Políticas Corporativas de Despesas & Diárias
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Defina tetos orçamentários, regras fiscais e parâmetros de cálculo para compliance
          </p>
        </div>

        <form onSubmit={handleSavePolicy} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Teto Diário para Refeição / Alimentação (R$)
              </label>
              <div className="relative">
                <span className="text-xs font-bold text-slate-500 absolute left-3 top-2.5">R$</span>
                <input
                  type="number"
                  step="0.01"
                  value={policy.maxDailyMeal}
                  onChange={e =>
                    setPolicy({ ...policy, maxDailyMeal: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full text-sm font-bold pl-9 pr-3 py-2 rounded-xl border border-[#44152e] bg-[#280c1d] text-white focus:outline-none focus:ring-2 focus:ring-[#9b1f41]"
                />
              </div>
              <span className="text-[11px] text-slate-400 mt-0.5 block">
                Valores acima deste teto exigem justificativa formal do colaborador
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Teto Diário de Hospedagem / Hotel (R$)
              </label>
              <div className="relative">
                <span className="text-xs font-bold text-slate-500 absolute left-3 top-2.5">R$</span>
                <input
                  type="number"
                  step="0.01"
                  value={policy.maxHotelDaily}
                  onChange={e =>
                    setPolicy({ ...policy, maxHotelDaily: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full text-sm font-bold pl-9 pr-3 py-2 rounded-xl border border-[#44152e] bg-[#280c1d] text-white focus:outline-none focus:ring-2 focus:ring-[#9b1f41]"
                />
              </div>
              <span className="text-[11px] text-slate-400 mt-0.5 block">
                Limite padrão para quartos individuais padrão standard
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Tarifa Padrão de Reembolso por Km Rodado (R$)
              </label>
              <div className="relative">
                <span className="text-xs font-bold text-slate-500 absolute left-3 top-2.5">R$</span>
                <input
                  type="number"
                  step="0.01"
                  value={policy.ratePerKm}
                  onChange={e =>
                    setPolicy({ ...policy, ratePerKm: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full text-sm font-bold pl-9 pr-3 py-2 rounded-xl border border-[#44152e] bg-[#280c1d] text-white focus:outline-none focus:ring-2 focus:ring-[#9b1f41]"
                />
              </div>
              <span className="text-[11px] text-slate-400 mt-0.5 block">
                Cobre combustível, desgaste mecânico e seguro do veículo do colaborador
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Exigir Nota Fiscal Oficial (NFC-e / NF-e) acima de (R$)
              </label>
              <div className="relative">
                <span className="text-xs font-bold text-slate-500 absolute left-3 top-2.5">R$</span>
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
                  className="w-full text-sm font-bold pl-9 pr-3 py-2 rounded-xl border border-[#44152e] bg-[#280c1d] text-white focus:outline-none focus:ring-2 focus:ring-[#9b1f41]"
                />
              </div>
              <span className="text-[11px] text-slate-400 mt-0.5 block">
                Despesas acima deste valor sem chave de acesso ou CNPJ serão glosadas
              </span>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#821a36] to-[#a32247] hover:from-[#961e3f] hover:to-[#ba2752] text-white text-xs font-bold shadow-md shadow-[#821a36]/30 transition-all cursor-pointer"
            >
              <Save className="w-4 h-4" /> Salvar Parâmetros
            </button>
          </div>
        </form>
      </div>

      {/* Backup & System Maintenance */}
      <div className="bg-[#200a16] rounded-2xl p-6 border border-[#381123] shadow-xs space-y-4">
        <div>
          <h3 className="text-sm font-bold text-white">Gerenciamento de Dados & Backup</h3>
          <p className="text-xs text-slate-400">
            Exportação de segurança, importação de arquivo JSON ou restauração dos dados
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            onClick={handleExportBackup}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#44152e] bg-[#280c1d] hover:bg-[#341126] text-slate-200 text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#f4728f]" /> Exportar Backup JSON
          </button>

          <label className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#44152e] bg-[#280c1d] hover:bg-[#341126] text-slate-200 text-xs font-semibold cursor-pointer">
            <Upload className="w-4 h-4 text-[#f4728f]" /> Importar Backup JSON
            <input type="file" accept=".json" onChange={handleImportBackup} className="hidden" />
          </label>

          <button
            onClick={() => setShowConfirmReset(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#3d111c] hover:bg-[#4d1624] border border-rose-800 text-rose-300 text-xs font-semibold cursor-pointer ml-auto"
          >
            <RotateCcw className="w-4 h-4 text-rose-400" /> Restaurar Dados de Exemplo
          </button>
        </div>
      </div>

      {/* Confirm Reset Modal */}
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
