// src/components/UpdateNotificationPopup.tsx
import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { RefreshCw, ArrowRight } from 'lucide-react';
import { updateCheckerService, RemoteVersionInfo } from '../services/updateCheckerService';

export const UpdateNotificationPopup: React.FC = () => {
  const location = useLocation();
  const [updateInfo, setUpdateInfo] = useState<RemoteVersionInfo | null>(null);
  const [isDismissed, setIsDismissed] = useState<boolean>(false);
  const [isReloading, setIsReloading] = useState<boolean>(false);

  useEffect(() => {
    const unsubscribe = updateCheckerService.subscribe((info) => {
      setUpdateInfo(info);
      setIsDismissed(false);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Persistência: sempre que o usuário navegar entre abas/módulos, reativa o aviso e checa o servidor
  useEffect(() => {
    if (updateInfo) {
      setIsDismissed(false);
    }
    updateCheckerService.checkForUpdates();
  }, [location.pathname, updateInfo]);

  if (!updateInfo || isDismissed) {
    return null;
  }

  const handleApplyUpdate = async () => {
    setIsReloading(true);
    await updateCheckerService.forceUpdateAndReload();
  };

  return (
    <div 
      className="fixed bottom-5 right-5 z-[9999] max-w-sm w-[calc(100vw-2.5rem)] animate-in fade-in slide-in-from-bottom-5 duration-300"
      role="alert"
      aria-live="assertive"
    >
      <div className="relative overflow-hidden rounded-2xl bg-slate-900/95 text-white p-4 sm:p-5 border border-slate-700/80 shadow-2xl shadow-black/80 backdrop-blur-xl">
        {/* Glow sutil de fundo */}
        <div className="absolute -top-10 -right-10 w-28 h-28 bg-sky-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-28 h-28 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3.5">
          {/* Indicador de atualização tecnológico, limpo e rotativo (sem caixa/borda azul grossa) */}
          <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
            <div className="absolute inset-0 rounded-full border border-slate-700/60" />
            <div className="absolute inset-0 rounded-full border-2 border-t-sky-400 border-r-sky-400/40 border-b-transparent border-l-transparent animate-spin" />
            <RefreshCw size={15} className={`text-sky-400 ${isReloading ? "animate-spin" : "animate-[spin_6s_linear_infinite]"}`} />
          </div>

          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-black text-white tracking-tight">
              Nova Atualização Disponível!
            </h4>

            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed font-medium">
              Clique para atualizar
            </p>

            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={handleApplyUpdate}
                disabled={isReloading}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-md shadow-sky-500/20 transition-all transform active:scale-95 cursor-pointer disabled:opacity-70"
              >
                {isReloading ? (
                  <>
                    <RefreshCw size={13} className="animate-spin text-slate-950" />
                    <span>Sincronizando...</span>
                  </>
                ) : (
                  <>
                    <span>Atualizar Agora</span>
                    <ArrowRight size={13} className="text-slate-950" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsDismissed(true)}
                disabled={isReloading}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700/80 text-slate-300 font-semibold text-xs transition cursor-pointer border border-slate-700/60"
              >
                Atualizar mais tarde
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

