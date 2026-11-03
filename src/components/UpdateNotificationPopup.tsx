// src/components/UpdateNotificationPopup.tsx
// Componente Oficial de Controle e Ativação Manual de Atualizações do CAPRI NEXUS
// Regra do Sistema: Nova versão NUNCA entra automaticamente. O botão ATUALIZAR é o gatilho exclusivo.

import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { 
  RefreshCw, 
  ArrowRight, 
  X, 
  AlertTriangle, 
  CheckCircle2, 
  ShieldCheck, 
  Sparkles 
} from 'lucide-react';
import { 
  updateCheckerService, 
  UpdateState, 
  UpdateStatusPayload 
} from '../services/updateCheckerService';

export const UpdateNotificationPopup: React.FC = () => {
  const location = useLocation();
  const [updateStatus, setUpdateStatus] = useState<UpdateStatusPayload>(() => 
    updateCheckerService.getStatusPayload()
  );
  const [isPostponed, setIsPostponed] = useState<boolean>(false);
  const [showUnsavedConfirmModal, setShowUnsavedConfirmModal] = useState<boolean>(false);
  const previousPathRef = useRef<string>(location.pathname);

  // Escuta detecção de atualizações pelo updateCheckerService
  useEffect(() => {
    const handleUpdate = (status: UpdateStatusPayload) => {
      setUpdateStatus(status);
      if (status.state === 'ATUALIZACAO_DISPONIVEL') {
        setIsPostponed(false);
      }
    };

    const unsubscribe = updateCheckerService.subscribe(handleUpdate);
    updateCheckerService.checkForUpdates().catch(() => {});

    return () => {
      unsubscribe();
    };
  }, []);

  // Regra Obrigatória: Sempre que o usuário trocar de tela no sistema:
  // Reavalia e reexibe o aviso caso haja atualização pendente não aplicada
  useEffect(() => {
    if (previousPathRef.current !== location.pathname) {
      previousPathRef.current = location.pathname;

      updateCheckerService.checkForUpdates().then((hasUpdate) => {
        if (hasUpdate || updateCheckerService.isUpdateAvailable) {
          setIsPostponed(false);
        }
      }).catch(() => {});
    }
  }, [location.pathname]);

  // Escuta também eventos internos de navegação de sub-abas
  useEffect(() => {
    const handleNavChange = () => {
      updateCheckerService.checkForUpdates().then((hasUpdate) => {
        if (hasUpdate || updateCheckerService.isUpdateAvailable) {
          setIsPostponed(false);
        }
      }).catch(() => {});
    };

    window.addEventListener('talos_navigation_change', handleNavChange);
    window.addEventListener('popstate', handleNavChange);
    return () => {
      window.removeEventListener('talos_navigation_change', handleNavChange);
      window.removeEventListener('popstate', handleNavChange);
    };
  }, []);

  // Detecção heurística de formulários com alterações pendentes na tela
  const checkHasActiveFormInputs = (): boolean => {
    try {
      if (typeof document === 'undefined') return false;
      const inputs = document.querySelectorAll('input:not([type="hidden"]):not([readonly]), textarea, select');
      for (let i = 0; i < inputs.length; i++) {
        const el = inputs[i] as HTMLInputElement | HTMLTextAreaElement;
        // Se houver texto digitado em algum campo de edição comum
        if (el.value && el.value.trim().length > 0 && !el.disabled && el.type !== 'button' && el.type !== 'submit') {
          return true;
        }
      }
    } catch (_) {}
    return false;
  };

  // Clique no botão principal ATUALIZAR
  const handleApplyUpdateClick = async () => {
    const hasUnsaved = checkHasActiveFormInputs();
    if (hasUnsaved) {
      // Exibe diálogo de confirmação seguro antes de atualizar
      setShowUnsavedConfirmModal(true);
      return;
    }

    await executeActivation();
  };

  const executeActivation = async () => {
    setShowUnsavedConfirmModal(false);
    await updateCheckerService.applyUpdateAndActivate();
  };

  // Adiar momentaneamente a notificação nesta visualização
  const handlePostpone = () => {
    setIsPostponed(true);
  };

  const isUpdating = updateStatus.state === 'APLICANDO_ATUALIZACAO';
  const isCompleted = updateStatus.state === 'ATUALIZACAO_CONCLUIDA';
  const isError = updateStatus.state === 'ERRO_AO_ATUALIZAR';

  // Se não houver atualização pendente ou se foi adiada temporariamente, não renderiza
  if (
    updateStatus.state === 'SISTEMA_ATUALIZADO' || 
    (isPostponed && !isUpdating && !isCompleted && !isError)
  ) {
    return null;
  }

  return (
    <>
      <aside 
        className="fixed z-[99999] select-none pointer-events-auto transition-all duration-300 animate-in fade-in slide-in-from-top-4
          /* Mobile: Rodapé centralizado */
          bottom-4 inset-x-3 max-w-sm mx-auto
          /* Desktop: Abaixo do cabeçalho, canto direito superior */
          sm:bottom-auto sm:inset-x-auto sm:top-20 sm:right-6 sm:mx-0 sm:max-w-xs
        "
        role="alert"
        aria-live="assertive"
      >
        <div className="relative overflow-hidden rounded-2xl bg-slate-900/95 dark:bg-[#071328]/95 text-white p-4 border border-sky-500/50 shadow-2xl shadow-sky-950/60 backdrop-blur-xl">
          {/* Brilho institucional azul de fundo */}
          <div className="absolute -top-10 -right-10 w-28 h-28 bg-sky-500/20 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute -bottom-10 -left-10 w-28 h-28 bg-blue-600/20 rounded-full blur-2xl pointer-events-none" />

          {/* Botão de Fechar / Adiar Momentaneamente */}
          {!isUpdating && !isCompleted && (
            <button
              type="button"
              onClick={handlePostpone}
              className="absolute top-3 right-3 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition cursor-pointer"
              title="Adiar temporariamente"
              aria-label="Adiar atualização"
            >
              <X size={15} />
            </button>
          )}

          <div className="relative z-10 flex flex-col gap-3">
            {/* Topo do Card */}
            <div className="flex items-center gap-3 pr-6">
              <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
                <div className="absolute inset-0 rounded-xl border border-sky-500/30 bg-sky-500/10" />
                {isUpdating ? (
                  <div className="absolute inset-0 rounded-xl border-2 border-t-sky-400 border-r-sky-400/40 border-b-transparent border-l-transparent animate-spin" />
                ) : null}
                
                {isCompleted ? (
                  <CheckCircle2 size={18} className="text-emerald-400" />
                ) : isError ? (
                  <AlertTriangle size={18} className="text-rose-400" />
                ) : (
                  <RefreshCw 
                    size={16} 
                    className={`text-sky-400 ${isUpdating ? "animate-spin" : "animate-[spin_6s_linear_infinite]"}`} 
                  />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <h4 className="text-sm font-black text-white tracking-tight leading-tight">
                  {isUpdating 
                    ? 'Aplicando atualização...' 
                    : isCompleted 
                    ? 'Atualização concluída' 
                    : isError 
                    ? 'Erro ao atualizar' 
                    : 'Atualização disponível'}
                </h4>
                <p className="text-[11px] text-sky-200/70 mt-0.5 leading-snug font-medium">
                  {isUpdating 
                    ? 'Sincronizando novo pacote e recarregando...' 
                    : isCompleted 
                    ? 'A nova versão foi aplicada com sucesso!' 
                    : isError 
                    ? 'Falha ao sincronizar. Clique para tentar novamente.' 
                    : 'Clique em Atualizar para ativar a nova versão'}
                </p>
              </div>
            </div>

            {/* Versões comparadas quando disponível */}
            {updateStatus.availableVersion && updateStatus.availableVersion !== updateStatus.currentVersion && (
              <div className="text-[10px] font-mono text-slate-300 bg-white/5 border border-white/10 rounded-lg px-2 py-1 flex items-center justify-between">
                <span>Versão Atual: <strong className="text-slate-200">{updateStatus.currentVersion}</strong></span>
                <span className="text-sky-400 font-bold">Nova disponível</span>
              </div>
            )}

            {/* Botão Oficial de Ação com Estados Homologados */}
            <button
              type="button"
              onClick={handleApplyUpdateClick}
              disabled={isUpdating || isCompleted}
              className={`w-full py-2.5 px-4 rounded-xl font-black text-xs flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer ${
                isCompleted 
                  ? 'bg-emerald-600 text-white cursor-default'
                  : isError
                  ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/30'
                  : 'bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 active:scale-95 text-white shadow-sky-500/30 disabled:opacity-75'
              }`}
            >
              {isUpdating ? (
                <>
                  <RefreshCw size={14} className="animate-spin text-white" />
                  <span>Aplicando Atualização...</span>
                </>
              ) : isCompleted ? (
                <>
                  <CheckCircle2 size={14} className="text-white" />
                  <span>Atualização Concluída</span>
                </>
              ) : isError ? (
                <>
                  <RefreshCw size={14} className="text-white" />
                  <span>Tentar Atualizar Novamente</span>
                </>
              ) : (
                <>
                  <span>Atualizar</span>
                  <ArrowRight size={14} className="text-white" />
                </>
              )}
            </button>
          </div>
        </div>
      </aside>

      {/* Modal Seguro: Confirmação de Atualização com Alterações Não Salvas */}
      {showUnsavedConfirmModal && (
        <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-scaleIn">
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                Alterações não salvas detectadas
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Existem alterações ou campos com dados não salvos nesta página. Se você aplicar a atualização agora, a página será recarregada para ativar a nova versão. Deseja aplicar a atualização mesmo assim?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowUnsavedConfirmModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs transition cursor-pointer"
              >
                Voltar e Salvar
              </button>
              <button
                type="button"
                onClick={executeActivation}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs transition cursor-pointer shadow-lg shadow-sky-600/20"
              >
                Atualizar Mesmo Assim
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default UpdateNotificationPopup;
