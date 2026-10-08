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
      className="fixed z-[99999] select-none pointer-events-auto transition-all duration-300 animate-in fade-in slide-in-from-top-4
        /* Mobile: Centro da tela no rodapé */
        bottom-4 inset-x-3 max-w-sm mx-auto
        /* Desktop: Abaixo do cabeçalho (top-20 para não tampar a barra superior), canto direito */
        sm:bottom-auto sm:inset-x-auto sm:top-20 sm:right-6 sm:mx-0 sm:max-w-xs
      "
      role="alert"
      aria-live="assertive"
    >
      <div className="relative overflow-hidden rounded-2xl bg-slate-900/95 dark:bg-[#071328]/95 text-white p-4 border border-sky-500/50 shadow-2xl shadow-sky-950/60 backdrop-blur-xl">
        {/* Glow azul sutil de fundo */}
        <div className="absolute -top-10 -right-10 w-28 h-28 bg-sky-500/20 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-28 h-28 bg-blue-600/20 rounded-full blur-2xl pointer-events-none" />

        {/* Botão de Fechar / Adiar Momentaneamente */}
        <button
          type="button"
          onClick={handlePostpone}
          disabled={isReloading}
          className="absolute top-3 right-3 p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition cursor-pointer"
          title="Adiar momentaneamente (lembrar ao trocar de tela)"
          aria-label="Adiar atualização"
        >
          <X size={15} />
        </button>

        <div className="relative z-10 flex flex-col gap-3">
          {/* Topo do Card: Ícone Azul + Escrita */}
          <div className="flex items-center gap-3 pr-6">
            {/* Indicador visual com rotação azul */}
            <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
              <div className="absolute inset-0 rounded-xl border border-sky-500/30 bg-sky-500/10" />
              <div className="absolute inset-0 rounded-xl border-2 border-t-sky-400 border-r-sky-400/40 border-b-transparent border-l-transparent animate-spin" />
              <RefreshCw size={16} className={`text-sky-400 ${isReloading ? "animate-spin" : "animate-[spin_6s_linear_infinite]"}`} />
            </div>

            <div className="flex-1 min-w-0">
              <h4 className="text-sm font-black text-white tracking-tight leading-tight">
                Nova atualização publicada
              </h4>
              <p className="text-[11px] text-sky-200/70 mt-0.5 leading-snug font-medium">
                Clique abaixo para carregar a nova versão
              </p>
            </div>
          </div>

          {/* Botão Atualizar quebrando linha com a escrita */}
          <button
            type="button"
            onClick={handleApplyUpdate}
            disabled={isReloading}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 active:scale-95 text-white font-black text-xs flex items-center justify-center gap-2 shadow-lg shadow-sky-500/30 transition-all cursor-pointer disabled:opacity-70"
          >
            {isReloading ? (
              <>
                <RefreshCw size={14} className="animate-spin text-white" />
                <span>Atualizando Sistema...</span>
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
  );
};

export default UpdateNotificationPopup;
