// src/components/UpdateNotificationPopup.tsx
import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { RefreshCw, ArrowRight, X } from 'lucide-react';
import { updateCheckerService, RemoteVersionInfo } from '../services/updateCheckerService';

export const UpdateNotificationPopup: React.FC = () => {
  const location = useLocation();
  const [updateInfo, setUpdateInfo] = useState<RemoteVersionInfo | null>(null);
  const [isReloading, setIsReloading] = useState<boolean>(false);
  const [isPostponed, setIsPostponed] = useState<boolean>(false);
  const previousPathRef = useRef<string>(location.pathname);

  // Escuta detecção de atualizações pelo updateCheckerService
  useEffect(() => {
    const handleUpdate = (info: RemoteVersionInfo) => {
      setUpdateInfo(info);
      setIsPostponed(false);
    };

    const unsubscribe = updateCheckerService.subscribe(handleUpdate);
    updateCheckerService.checkForUpdates().catch(() => {});

    return () => {
      unsubscribe();
    };
  }, []);

  // Regra Obrigatória: Sempre que o usuário trocar de aba/rota no sistema:
  // 1. Verifica se existe uma nova versão no servidor
  // 2. Se houver atualização disponível (mesmo que tenha adiado antes), reexibe o aviso obrigatoriamente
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

  // Aplica a atualização de forma explícita por clique do operador
  const handleApplyUpdate = async () => {
    setIsReloading(true);
    await updateCheckerService.forceUpdateAndReload();
  };

  // Adiar momentaneamente a atualização para continuar na tela atual
  const handlePostpone = () => {
    setIsPostponed(true);
  };

  // Se não houver atualização disponível ou se foi adiada nesta tela específica, não exibe
  if (!updateInfo || isPostponed) {
    return null;
  }

  return (
    <aside 
      className="fixed z-[99999] select-none transition-all duration-300 animate-in fade-in slide-in-from-top-3
        /* Mobile: Centro da tela no rodapé */
        bottom-4 inset-x-3 max-w-sm mx-auto
        /* Desktop: Canto superior direito */
        sm:bottom-auto sm:inset-x-auto sm:top-5 sm:right-5 sm:mx-0 sm:max-w-md
      "
      role="alert"
      aria-live="polite"
    >
      <div className="relative flex items-center gap-3 p-3 sm:p-3.5 rounded-2xl bg-slate-900/95 dark:bg-slate-900/95 border border-amber-500/40 shadow-2xl backdrop-blur-md text-slate-100 shadow-black/50">
        {/* Glow sutil */}
        <div className="absolute -top-6 -right-6 w-20 h-20 bg-amber-500/20 rounded-full blur-xl pointer-events-none" />

        {/* Ícone Pulsante */}
        <div className="relative p-2 sm:p-2.5 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/20 shrink-0">
          <RefreshCw 
            size={18} 
            className={isReloading ? "animate-spin text-amber-400" : "animate-[spin_6s_linear_infinite]"} 
          />
          <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-500"></span>
          </span>
        </div>

        {/* Mensagem solicitada: apenas "Nova atualização publicada" */}
        <div className="flex-1 min-w-0 pr-1">
          <h4 className="text-xs sm:text-sm font-bold text-slate-100 tracking-tight leading-tight">
            Nova atualização publicada
          </h4>
        </div>

        {/* Botão Atualizar */}
        <button
          type="button"
          onClick={handleApplyUpdate}
          disabled={isReloading}
          className="py-2 px-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-slate-950 font-black text-xs shrink-0 flex items-center gap-1.5 shadow-md shadow-amber-500/25 transition-all cursor-pointer disabled:opacity-50"
        >
          {isReloading ? (
            <>
              <RefreshCw size={12} className="animate-spin text-slate-950" />
              <span>Atualizando...</span>
            </>
          ) : (
            <>
              <span>Atualizar</span>
              <ArrowRight size={13} className="text-slate-950" />
            </>
          )}
        </button>

        {/* Botão de Fechar / Adiar Momentaneamente */}
        <button
          type="button"
          onClick={handlePostpone}
          disabled={isReloading}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/80 transition-colors cursor-pointer shrink-0"
          title="Adiar momentaneamente (lembrar ao trocar de tela)"
          aria-label="Adiar atualização"
        >
          <X size={14} />
        </button>
      </div>
    </aside>
  );
};

export default UpdateNotificationPopup;
