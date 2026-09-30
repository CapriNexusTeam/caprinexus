// src/components/logisticaBalanca/components/NovoControleLoteModal.tsx
// Modal de Lançamento e Edição de Lote no Balanção / Armazém

import React, { useState, useEffect, useMemo } from 'react';
import { 
  X, 
  Check, 
  Scale, 
  Calendar, 
  FileText, 
  Hash, 
  Building2, 
  Truck, 
  Calculator,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  AlertCircle
} from 'lucide-react';
import { ControleLoteRecord } from '../types';
import { calcularMetricasLote } from '../mockData';
import { useAuth } from '../../../context/AuthContext';
import { useNotify } from '../../../context/NotificationContext';

interface NovoControleLoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (record: Omit<ControleLoteRecord, 'id'> & { id?: string }) => Promise<void> | void;
  editingRecord?: ControleLoteRecord | null;
}

export const NovoControleLoteModal: React.FC<NovoControleLoteModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingRecord
}) => {
  const { user } = useAuth();
  const { notify } = useNotify();

  const [data, setData] = useState('');
  const [contrato, setContrato] = useState('');
  const [lote, setLote] = useState('');
  const [guia, setGuia] = useState('');
  const [qtdSacasNfe, setQtdSacasNfe] = useState<number | ''>('');
  const [pesoOrigemKg, setPesoOrigemKg] = useState<number | ''>('');
  const [pesoBalancaoKg, setPesoBalancaoKg] = useState<number | ''>('');
  const [pesoArmazemKg, setPesoArmazemKg] = useState<number | ''>('');
  const [observacoes, setObservacoes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      if (editingRecord) {
        setData(editingRecord.data || '');
        setContrato(editingRecord.contrato || '');
        setLote(editingRecord.lote || '');
        setGuia(editingRecord.guia || '');
        setQtdSacasNfe(editingRecord.qtdSacasNfe ?? '');
        setPesoOrigemKg(editingRecord.pesoOrigemKg ?? '');
        setPesoBalancaoKg(editingRecord.pesoBalancaoKg ?? '');
        setPesoArmazemKg(editingRecord.pesoArmazemKg ?? '');
        setObservacoes(editingRecord.observacoes || '');
      } else {
        const today = new Date().toISOString().split('T')[0];
        setData(today);
        setContrato('');
        setLote('');
        setGuia('');
        setQtdSacasNfe('');
        setPesoOrigemKg('');
        setPesoBalancaoKg('');
        setPesoArmazemKg('');
        setObservacoes('');
      }
    }
  }, [isOpen, editingRecord]);

  // Cálculos dinâmicos em tempo real enquanto o operador digita os 4 valores numéricos
  const previewCalculos = useMemo(() => {
    return calcularMetricasLote({
      qtdSacasNfe: Number(qtdSacasNfe) || 0,
      pesoOrigemKg: Number(pesoOrigemKg) || 0,
      pesoBalancaoKg: Number(pesoBalancaoKg) || 0,
      pesoArmazemKg: Number(pesoArmazemKg) || 0
    });
  }, [qtdSacasNfe, pesoOrigemKg, pesoBalancaoKg, pesoArmazemKg]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!data.trim()) {
      notify.warning('Informe a data do lançamento.', 'Data Obrigatória');
      return;
    }
    if (!lote.trim()) {
      notify.warning('Informe o identificador do lote.', 'Lote Obrigatório');
      return;
    }
    if (qtdSacasNfe === '' || Number(qtdSacasNfe) <= 0) {
      notify.warning('Informe a quantidade de sacas da NF-e.', 'Sacas Obrigatórias');
      return;
    }
    if (pesoBalancaoKg === '' || Number(pesoBalancaoKg) <= 0) {
      notify.warning('Informe o peso aferido no balanção rodoviário.', 'Peso Balanção Obrigatório');
      return;
    }

    setIsSubmitting(true);
    try {
      const currentUserName = user?.username || user?.email || 'Operador Balança';
      const recordPayload: Omit<ControleLoteRecord, 'id'> & { id?: string } = {
        id: editingRecord?.id,
        data: data.trim(),
        contrato: contrato.trim(),
        lote: lote.trim(),
        guia: guia.trim(),
        qtdSacasNfe: Number(qtdSacasNfe) || 0,
        pesoOrigemKg: Number(pesoOrigemKg) || 0,
        pesoBalancaoKg: Number(pesoBalancaoKg) || 0,
        pesoArmazemKg: Number(pesoArmazemKg) || 0,
        observacoes: observacoes.trim(),
        criadoPor: editingRecord?.criadoPor || currentUserName,
        criadoEm: editingRecord?.criadoEm || new Date().toISOString(),
        atualizadoEm: new Date().toISOString()
      };

      await onSave(recordPayload);
      onClose();
    } catch (err: any) {
      console.error('Erro ao salvar lote:', err);
      notify.error(`Erro ao gravar lote: ${err.message || 'Falha de comunicação'}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-[100000] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div 
        className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho do Modal */}
        <div className="bg-gradient-to-r from-indigo-600 via-indigo-700 to-purple-700 p-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/20 rounded-2xl backdrop-blur-md shrink-0">
              <Scale size={24} className="text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black tracking-tight text-white">
                  {editingRecord ? 'Editar Controle de Lote' : 'Novo Lançamento de Lote'}
                </h3>
                {editingRecord && (
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-white/20 text-white">
                    {editingRecord.lote}
                  </span>
                )}
              </div>
              <p className="text-xs text-indigo-100">
                Aferição de pesagens: Origem x Balanção x Armazém
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/20 text-white/80 hover:text-white transition cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        {/* Formulário com Scroll Customizado */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1 custom-scrollbar">
          
          {/* Linha 1: Dados Cadastrais (Data, Guia, Contrato, Lote) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                <Calendar size={13} className="text-indigo-500" />
                <span>Data *</span>
              </label>
              <input
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                <Truck size={13} className="text-indigo-500" />
                <span>Guia</span>
              </label>
              <input
                type="text"
                value={guia}
                onChange={(e) => setGuia(e.target.value)}
                placeholder="Ex: G-77210"
                className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none uppercase font-mono font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                <FileText size={13} className="text-indigo-500" />
                <span>Contrato</span>
              </label>
              <input
                type="text"
                value={contrato}
                onChange={(e) => setContrato(e.target.value)}
                placeholder="Ex: CT-2026-88"
                className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none uppercase font-mono font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
                <Hash size={13} className="text-indigo-500" />
                <span>Lote *</span>
              </label>
              <input
                type="text"
                value={lote}
                onChange={(e) => setLote(e.target.value)}
                placeholder="Ex: LT-01"
                required
                className="w-full px-3 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none uppercase font-mono font-bold"
              />
            </div>
          </div>

          {/* Linha 2: Os 4 Valores Numéricos Manuais */}
          <div className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-900/50">
            <span className="block text-[11px] font-black uppercase tracking-wider text-indigo-900 dark:text-indigo-300 mb-3 flex items-center gap-1.5">
              <Calculator size={14} className="text-indigo-600 dark:text-indigo-400" />
              <span>Valores de Entrada para Cálculo Automático</span>
            </span>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Qtd Sacas (NF-e) *
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={qtdSacasNfe}
                  onChange={(e) => setQtdSacasNfe(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                  placeholder="Ex: 500"
                  required
                  className="w-full px-3 py-2 text-sm sm:text-base font-black font-mono bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-800 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Peso Origem (kg)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={pesoOrigemKg}
                  onChange={(e) => setPesoOrigemKg(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  placeholder="Ex: 30120"
                  className="w-full px-3 py-2 text-sm sm:text-base font-black font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Peso Balanção (kg) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={pesoBalancaoKg}
                  onChange={(e) => setPesoBalancaoKg(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  placeholder="Ex: 30080"
                  required
                  className="w-full px-3 py-2 text-sm sm:text-base font-black font-mono bg-white dark:bg-slate-900 border border-indigo-400 dark:border-indigo-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Peso Armazém (kg)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.1"
                  value={pesoArmazemKg}
                  onChange={(e) => setPesoArmazemKg(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  placeholder="Ex: 30020"
                  className="w-full px-3 py-2 text-sm sm:text-base font-black font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Painel de Resultados Calculados em Tempo Real (Prévias Automáticas) */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
            <span className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
              Cálculos Automáticos do Sistema (Prévia Instantânea)
            </span>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-500 block">Peso Saca (Balanção)</span>
                <span className="font-mono font-black text-slate-900 dark:text-white text-sm">
                  {previewCalculos.pesoSacaBalancao > 0 ? `${previewCalculos.pesoSacaBalancao.toFixed(2)} kg` : '-'}
                </span>
                <span className="text-[9px] text-slate-400 block mt-0.5">Balanção / NF-e</span>
              </div>

              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-500 block">Qtd Sacas (Físico)</span>
                <span className="font-mono font-black text-indigo-600 dark:text-indigo-400 text-sm">
                  {previewCalculos.qtdSacasFisico > 0 ? previewCalculos.qtdSacasFisico.toFixed(2) : '-'}
                </span>
                <span className="text-[9px] text-slate-400 block mt-0.5">Peso Armazém / 60</span>
              </div>

              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-500 block">Peso Saca (Físico)</span>
                <span className="font-mono font-black text-slate-900 dark:text-white text-sm">
                  {previewCalculos.pesoSacaFisico > 0 ? `${previewCalculos.pesoSacaFisico.toFixed(2)} kg` : '-'}
                </span>
                <span className="text-[9px] text-slate-400 block mt-0.5">Armazém / NF-e</span>
              </div>

              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-500 block">Dif. Balanção x Origem</span>
                <span className={`font-mono font-black text-sm flex items-center gap-1 ${
                  previewCalculos.diferencaBalancaoOrigem < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                }`}>
                  {previewCalculos.diferencaBalancaoOrigem > 0 ? '+' : ''}
                  {previewCalculos.diferencaBalancaoOrigem.toFixed(1)} kg
                </span>
                <span className="text-[9px] text-slate-400 block mt-0.5">Balanção - Origem</span>
              </div>

              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-500 block">Dif. Armazém x Balanção</span>
                <span className={`font-mono font-black text-sm flex items-center gap-1 ${
                  previewCalculos.diferencaArmazemBalancao < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                }`}>
                  {previewCalculos.diferencaArmazemBalancao > 0 ? '+' : ''}
                  {previewCalculos.diferencaArmazemBalancao.toFixed(1)} kg
                </span>
                <span className="text-[9px] text-slate-400 block mt-0.5">Armazém - Balanção</span>
              </div>

              <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] text-slate-500 block">Dif. Armazém x Origem</span>
                <span className={`font-mono font-black text-sm flex items-center gap-1 ${
                  previewCalculos.diferencaArmazemOrigem < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'
                }`}>
                  {previewCalculos.diferencaArmazemOrigem > 0 ? '+' : ''}
                  {previewCalculos.diferencaArmazemOrigem.toFixed(1)} kg
                </span>
                <span className="text-[9px] text-slate-400 block mt-0.5">Armazém - Origem</span>
              </div>
            </div>
          </div>

          {/* Observações */}
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1">
              <FileText size={13} className="text-slate-400" />
              <span>Observações Operacionais</span>
            </label>
            <textarea
              rows={2}
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              placeholder="Ex: Quebra aceitável por perda de umidade no transporte..."
              className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          {/* Rodapé com Botões */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-black rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white shadow-md shadow-indigo-500/20 active:scale-95 transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Check size={16} />
              <span>{isSubmitting ? 'Salvando...' : 'Salvar Lote'}</span>
            </button>
          </div>

        </form>
      </div>
    </div>
  );
};
