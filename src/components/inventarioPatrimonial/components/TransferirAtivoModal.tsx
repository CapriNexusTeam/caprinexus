import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Truck,
  ArrowRight,
  MapPin,
  User,
  Building2,
  Calendar,
  Check,
  AlertCircle
} from 'lucide-react';
import { AssetRecord, AssetMovement, MacroArea } from '../types';
import { MACRO_AREAS_INFO } from '../mockData';
import { getMacroAreaLabel } from '../utils';

interface TransferirAtivoModalProps {
  asset: AssetRecord | null;
  isOpen: boolean;
  onClose: () => void;
  onSaveTransfer: (updatedAsset: AssetRecord, movement: AssetMovement) => Promise<void>;
  currentUserName?: string;
}

export const TransferirAtivoModal: React.FC<TransferirAtivoModalProps> = ({
  asset,
  isOpen,
  onClose,
  onSaveTransfer,
  currentUserName = 'Operador TALOS'
}) => {
  if (!isOpen || !asset) return null;

  const [destinoMacroArea, setDestinoMacroArea] = useState<MacroArea>(asset.macroArea);
  const [destinoSala, setDestinoSala] = useState('');
  const [destinoSetor, setDestinoSetor] = useState(asset.setor || '');
  const [destinoResponsavel, setDestinoResponsavel] = useState('');
  const [motivo, setMotivo] = useState('');
  const [dataMovimentacao, setDataMovimentacao] = useState(new Date().toISOString().split('T')[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destinoSala.trim() || !destinoResponsavel.trim() || !motivo.trim()) {
      setErrorMsg('Por favor, preencha o novo ambiente, o novo responsável e a justificativa da movimentação.');
      return;
    }

    try {
      setIsSubmitting(true);
      setErrorMsg('');

      const movement: AssetMovement = {
        id: `mov-${Date.now()}`,
        data: dataMovimentacao,
        origemSetor: asset.setor || getMacroAreaLabel(asset.macroArea),
        destinoSetor: destinoSetor.trim() || getMacroAreaLabel(destinoMacroArea),
        origemSala: asset.room,
        destinoSala: destinoSala.trim(),
        origemResponsavel: asset.responsavel,
        destinoResponsavel: destinoResponsavel.trim(),
        motivo: motivo.trim(),
        usuarioRegistro: currentUserName
      };

      const updatedAsset: AssetRecord = {
        ...asset,
        macroArea: destinoMacroArea,
        setor: destinoSetor.trim() || getMacroAreaLabel(destinoMacroArea),
        room: destinoSala.trim(),
        responsavel: destinoResponsavel.trim(),
        movimentacoes: [...(asset.movimentacoes || []), movement]
      };

      await onSaveTransfer(updatedAsset, movement);
      onClose();
    } catch (err) {
      console.error('Erro ao transferir ativo:', err);
      setErrorMsg('Falha ao salvar transferência. Verifique a conexão com o banco de dados.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-5">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
              <Truck size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Movimentação Física de Ativo
              </h3>
              <p className="text-xs text-slate-500">
                Transferência de setor, ambiente ou custodiante responsável
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Informações do Ativo Selecionado */}
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <div>
            <span className="font-mono text-xs font-black px-2 py-0.5 rounded bg-amber-500 text-slate-950">
              {asset.tag}
            </span>
            <h4 className="text-xs font-bold text-slate-900 dark:text-white mt-1">
              {asset.description}
            </h4>
            <span className="text-[11px] text-slate-500">
              Marca: {asset.manufacturer || 'N/A'} • Série: {asset.serialNumber || 'N/A'}
            </span>
          </div>
          <div className="text-right text-xs">
            <span className="text-slate-400 block text-[10px] uppercase font-semibold">Local Atual</span>
            <strong className="text-slate-700 dark:text-slate-300">{asset.room}</strong>
            <span className="block text-[10px] text-slate-400">{getMacroAreaLabel(asset.macroArea)}</span>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Origem -> Destino Visual */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <div>
              <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                Origem Atual
              </span>
              <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{asset.room}</p>
              <p className="text-[10px] text-slate-500">Resp: {asset.responsavel || 'Não atribuído'}</p>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400 block mb-1 flex items-center gap-1">
                <ArrowRight size={12} /> Novo Destino
              </span>
              <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                {destinoSala.trim() || 'A definir...'}
              </p>
              <p className="text-[10px] text-slate-500">
                Resp: {destinoResponsavel.trim() || 'A definir...'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Nova Macro-Área *
              </label>
              <select
                value={destinoMacroArea}
                onChange={e => setDestinoMacroArea(e.target.value as MacroArea)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
              >
                {Object.entries(MACRO_AREAS_INFO).map(([key, info]) => (
                  <option key={key} value={key}>
                    {info.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Nova Sala / Localização *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Sala de Torra, Oficina Mecânica..."
                value={destinoSala}
                onChange={e => setDestinoSala(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Novo Responsável / Custodiante *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Carlos Mecânico, Wilian..."
                value={destinoResponsavel}
                onChange={e => setDestinoResponsavel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Data da Transferência *
              </label>
              <input
                type="date"
                required
                value={dataMovimentacao}
                onChange={e => setDataMovimentacao(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
              Motivo / Justificativa da Movimentação *
            </label>
            <textarea
              rows={2}
              required
              placeholder="Descreva o motivo da troca de ambiente ou de responsável (ex: Reforma na linha 1, realocação de operador, etc.)..."
              value={motivo}
              onChange={e => setMotivo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white leading-relaxed"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold hover:bg-slate-300 transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold flex items-center gap-1.5 shadow-md transition cursor-pointer"
            >
              <Check size={15} />
              <span>{isSubmitting ? 'Registrando...' : 'Confirmar Transferência'}</span>
            </button>
          </div>
        </form>

      </div>
    </div>,
    document.body
  );
};
