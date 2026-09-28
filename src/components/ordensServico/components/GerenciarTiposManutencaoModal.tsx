// src/components/ordensServico/components/GerenciarTiposManutencaoModal.tsx
// Modal Administrativo para Edição e Adição de Novos Tipos de Manutenção no TALOS

import React, { useState } from 'react';
import { X, Plus, Trash2, RotateCcw, Check, Settings, AlertCircle, Wrench } from 'lucide-react';
import { manutencaoService, TIPOS_MANUTENCAO_PADRAO } from '../../../services/manutencaoService';
import { useNotify } from '../../../context/NotificationContext';

interface GerenciarTiposManutencaoModalProps {
  isOpen: boolean;
  onClose: () => void;
  tiposAtuais: string[];
  onTiposUpdated: (novosTipos: string[]) => void;
}

export const GerenciarTiposManutencaoModal: React.FC<GerenciarTiposManutencaoModalProps> = ({
  isOpen,
  onClose,
  tiposAtuais,
  onTiposUpdated
}) => {
  const { notify } = useNotify();
  const [tipos, setTipos] = useState<string[]>(tiposAtuais);
  const [novoTipo, setNovoTipo] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Sincroniza sempre que o modal abre com a lista atual
  React.useEffect(() => {
    if (isOpen) {
      setTipos(tiposAtuais);
      setNovoTipo('');
    }
  }, [isOpen, tiposAtuais]);

  if (!isOpen) return null;

  const handleAddTipo = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = novoTipo.trim();
    if (!clean) return;

    if (tipos.some(t => t.toLowerCase() === clean.toLowerCase())) {
      notify.warning({
        title: 'Tipo Existente',
        message: `O tipo de manutenção "${clean}" já está na lista.`
      });
      return;
    }

    setTipos(prev => [...prev, clean]);
    setNovoTipo('');
  };

  const handleRemoveTipo = (tipoToRemove: string) => {
    if (tipos.length <= 1) {
      notify.warning({
        title: 'Operação Não Permitida',
        message: 'O sistema precisa manter ao menos 1 tipo de manutenção configurado.'
      });
      return;
    }
    setTipos(prev => prev.filter(t => t !== tipoToRemove));
  };

  const handleResetDefaults = () => {
    setTipos(TIPOS_MANUTENCAO_PADRAO);
    notify.info({
      title: 'Padrões Restaurados',
      message: 'A lista foi redefinida com os 7 tipos oficiais recomendados.'
    });
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await manutencaoService.salvarTiposManutencao(tipos);
      onTiposUpdated(tipos);
      notify.success({
        title: 'Tipos Atualizados!',
        message: 'Os tipos de manutenção foram salvos no Firestore com sucesso.'
      });
      onClose();
    } catch (err: any) {
      console.error('Erro ao salvar tipos de manutenção:', err);
      notify.error({
        title: 'Erro ao Salvar',
        message: err?.message || 'Falha ao sincronizar com o banco de dados.'
      });
    } finally {
      setIsSaving(false);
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
        className="relative w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
              <Settings size={20} />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Gerenciar Tipos de Manutenção
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Adicione, remova ou personalize os tipos disponíveis para ordens de serviço.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Corpo do Modal */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1 custom-scrollbar">
          
          {/* Formulário de Adição */}
          <form onSubmit={handleAddTipo} className="flex gap-2">
            <input
              type="text"
              value={novoTipo}
              onChange={(e) => setNovoTipo(e.target.value)}
              placeholder="Digite o novo tipo (ex: Calibração, Lubrificação)..."
              className="flex-1 px-3.5 py-2 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!novoTipo.trim()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer shrink-0 shadow-sm"
            >
              <Plus size={16} />
              <span>Adicionar</span>
            </button>
          </form>

          {/* Lista de Tipos Cadastrados */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
              Tipos Atuais ({tipos.length})
            </span>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-700/80 rounded-2xl overflow-hidden bg-slate-50/50 dark:bg-slate-950/30">
              {tipos.map((tipo, idx) => {
                const isPadrao = TIPOS_MANUTENCAO_PADRAO.includes(tipo);
                return (
                  <div 
                    key={`${tipo}-${idx}`}
                    className="p-3 flex items-center justify-between text-xs hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{tipo}</span>
                      {isPadrao && (
                        <span className="text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-900">
                          Padrão
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveTipo(tipo)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition cursor-pointer rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50"
                      title={`Remover "${tipo}"`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dica Informativa */}
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-300">
            <AlertCircle size={15} className="shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span className="text-[11px] leading-relaxed">
              As alterações salvas afetarão as opções de abertura de O.S para todos os usuários da unidade Capricornio.
            </span>
          </div>
        </div>

        {/* Rodapé com Ações */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/50 dark:bg-slate-900/50">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Restaurar 7 Padrões</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="px-5 py-2 text-xs font-black text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-md disabled:opacity-50"
            >
              <Check size={14} />
              <span>{isSaving ? 'Salvando...' : 'Salvar Alterações'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
