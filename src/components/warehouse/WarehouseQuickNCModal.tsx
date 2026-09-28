import React, { useState } from 'react';
import { NonConformance, ProductionEntry, WarehouseSector } from '../../types';
import { loadNcData, saveNcData } from '../../services/warehouseData';
import { 
  AlertTriangle, 
  ShieldAlert, 
  X, 
  Save, 
  CheckCircle2, 
  FileText, 
  Layers, 
  User, 
  Calendar 
} from 'lucide-react';

interface WarehouseQuickNCModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialEntry?: ProductionEntry | null;
  initialLot?: string;
  initialSector?: string;
  initialReason?: string;
  addNotification?: (message: string, type: 'success' | 'info' | 'error') => void;
}

export const WarehouseQuickNCModal: React.FC<WarehouseQuickNCModalProps> = ({
  isOpen,
  onClose,
  initialEntry,
  initialLot = '',
  initialSector = 'ARMAZÉM',
  initialReason = '',
  addNotification,
}) => {
  if (!isOpen) return null;

  const lotNumber = initialEntry?.numGuia || initialLot || 'LOTE NÃO INFORMADO';
  const entrySector = initialEntry?.setor || initialSector || 'ARMAZÉM';

  // Generate dynamic NC code
  const [numeroNc, setNumeroNc] = useState<string>(() => {
    const year = new Date().getFullYear();
    const rand = Math.floor(100 + Math.random() * 900);
    return `NC ${rand}/${String(year).slice(-2)}`;
  });

  const [tipoDesvio, setTipoDesvio] = useState<string>(() => {
    if (initialReason) return initialReason;
    if (initialEntry) {
      if (initialEntry.motivoParada) {
        return `Downtime excessivo no Lote ${initialEntry.numGuia}: ${initialEntry.motivoParada} (${initialEntry.horasSemProducao} paradas)`;
      }
      return `Desvio identificado no processamento do Lote ${initialEntry.numGuia} (${initialEntry.atividade})`;
    }
    return '';
  });

  const [localSetor, setLocalSetor] = useState<string>(entrySector);
  const [gravidade, setGravidade] = useState<'BAIXA' | 'MÉDIA' | 'ALTA' | 'CRÍTICA'>('MÉDIA');
  const [responsavel, setResponsavel] = useState<string>('Controle de Qualidade');
  const [prazo, setPrazo] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().split('T')[0];
  });
  const [acaoCorretiva, setAcaoCorretiva] = useState<string>('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!numeroNc.trim() || !tipoDesvio.trim()) {
      addNotification?.('Preencha o número da NC e a descrição do desvio.', 'error');
      return;
    }

    const currentNCs = loadNcData();
    const newRecord: NonConformance = {
      id: `nc-${Date.now()}`,
      numeroNc: numeroNc.trim().toUpperCase(),
      tipoDesvio: tipoDesvio.trim(),
      localSetor,
      status: 'EM TRATAMENTO',
      gravidade,
      responsavel,
      data: new Date().toISOString().split('T')[0],
      prazo,
      acaoCorretiva: acaoCorretiva.trim() || 'Ação de contenção e bloqueio preventivo do lote para inspeção.',
    };

    saveNcData([newRecord, ...currentNCs]);
    addNotification?.(`Não Conformidade ${newRecord.numeroNc} aberta com sucesso para o Lote ${lotNumber}!`, 'success');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="px-6 py-4 bg-rose-950 text-white flex items-center justify-between border-b border-rose-900">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-rose-500/20 text-rose-400 border border-rose-500/30">
              <ShieldAlert size={20} />
            </div>
            <div>
              <h3 className="text-base font-black uppercase tracking-wide">
                Abertura de Não Conformidade (NC)
              </h3>
              <p className="text-xs text-rose-300">
                Vínculo imediato com apontamento de produção e rastreabilidade de lote.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-rose-300 hover:text-white hover:bg-rose-900 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          
          {/* Linked Lot Info Banner */}
          <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 rounded-xl flex items-center justify-between text-xs">
            <div>
              <span className="text-[10px] uppercase font-bold text-rose-500 block">Lote / Guia Vinculada:</span>
              <strong className="text-sm font-mono font-black text-rose-900 dark:text-rose-100">{lotNumber}</strong>
            </div>
            <div className="text-right">
              <span className="text-[10px] uppercase font-bold text-slate-500 block">Setor Operacional:</span>
              <span className="font-bold text-slate-700 dark:text-slate-300">{localSetor}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Número da NC <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={numeroNc}
                onChange={(e) => setNumeroNc(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-xl text-sm font-mono font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Gravidade do Desvio
              </label>
              <select
                value={gravidade}
                onChange={(e) => setGravidade(e.target.value as any)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-xl text-sm font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-rose-500 focus:outline-none"
              >
                <option value="BAIXA">BAIXA (Ajuste Simples)</option>
                <option value="MÉDIA">MÉDIA (Requer Atenção)</option>
                <option value="ALTA">ALTA (Risco de Qualidade/Quebra)</option>
                <option value="CRÍTICA">CRÍTICA (Bloqueio Total de Lote)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Descrição do Desvio / Causa-Raiz <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={3}
              value={tipoDesvio}
              onChange={(e) => setTipoDesvio(e.target.value)}
              placeholder="Descreva detalhadamente a não conformidade encontrada no lote..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-rose-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Responsável pelo Tratamento
              </label>
              <input
                type="text"
                value={responsavel}
                onChange={(e) => setResponsavel(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                Prazo Limite para Resolução
              </label>
              <input
                type="date"
                value={prazo}
                onChange={(e) => setPrazo(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-rose-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              Ação Imediata / Disposição de Bloqueio
            </label>
            <input
              type="text"
              value={acaoCorretiva}
              onChange={(e) => setAcaoCorretiva(e.target.value)}
              placeholder="Ex: Segregação das sacas na quadra B, ajuste na mesa densimétrica..."
              className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-xl text-xs font-medium text-slate-900 dark:text-slate-100 focus:ring-2 focus:ring-rose-500 focus:outline-none"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-rose-600/30 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Save size={15} />
              <span>Registrar Não Conformidade</span>
            </button>
          </div>

        </form>

      </div>
    </div>
  );
};
