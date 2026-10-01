// src/components/UpdateNotificationPopup.tsx
import React, { useState, useEffect } from 'react';
import { RefreshCw, ArrowRight } from 'lucide-react';
import { updateCheckerService, RemoteVersionInfo } from '../services/updateCheckerService';

export const UpdateNotificationPopup: React.FC = () => {
  const [updateInfo, setUpdateInfo] = useState<RemoteVersionInfo | null>(null);
  const [isReloading, setIsReloading] = useState<boolean>(false);

  // Aplica a atualização de forma estritamente explícita por clique do operador
  const handleApplyUpdate = async () => {
    setIsReloading(true);
    await updateCheckerService.forceUpdateAndReload();
  };

  // Escuta detecção de atualizações pelo updateCheckerService
  // REGRA DO SISTEMA: Desativadas atualizações automáticas / recarregamentos sem ação do usuário.
  // O sistema NÃO deve recarregar a tela sozinho. O usuário decide quando atualizar.
  useEffect(() => {
    const handleUpdate = (info: RemoteVersionInfo) => {
      setUpdateInfo(info);
    };

    const unsubscribe = updateCheckerService.subscribe(handleUpdate);
    return () => {
      unsubscribe();
    };
  }, []);

  // Se não houver atualização disponível, não renderiza nada
  if (!updateInfo) {
    return null;
  }

  return (
    <div 
      className="fixed bottom-5 right-5 z-[9999] max-w-sm w-[calc(100vw-2.5rem)] animate-in fade-in slide-in-from-bottom-5 duration-300 pointer-events-auto select-none"
      role="alert"
      aria-live="assertive"
    >
      <div className="relative overflow-hidden rounded-2xl bg-slate-900/95 text-white p-4 sm:p-5 border border-slate-700/80 shadow-2xl shadow-black/80 backdrop-blur-xl">
        {/* Glow sutil de fundo */}
        <div className="absolute -top-10 -right-10 w-28 h-28 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-28 h-28 bg-sky-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3.5">
          {/* Indicador visual de atualização */}
          <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
            <div className="absolute inset-0 rounded-full border border-slate-700/60" />
            <div className="absolute inset-0 rounded-full border-2 border-t-amber-400 border-r-amber-400/40 border-b-transparent border-l-transparent animate-spin" />
            <RefreshCw size={15} className={`text-amber-400 ${isReloading ? "animate-spin" : "animate-[spin_6s_linear_infinite]"}`} />
          </div>

          <div className="flex-1 min-w-0">
            <h4 className="text-sm font-black text-white tracking-tight">
              Nova atualização disponível
            </h4>

            <p className="text-xs text-slate-400 mt-0.5 leading-relaxed font-medium">
              Uma nova versão foi publicada. Você decide quando atualizar:
            </p>

            {/* Ação explícita para o usuário realizar a atualização */}
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={handleApplyUpdate}
                disabled={isReloading}
                className="w-full px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-md shadow-amber-500/25 transition-all transform active:scale-95 cursor-pointer disabled:opacity-70"
              >
                {isReloading ? (
                  <>
                    <RefreshCw size={14} className="animate-spin text-slate-950" />
                    <span>Atualizando Sistema...</span>
                  </>
                ) : (
                  <>
                    <span>Atualizar agora</span>
                    <ArrowRight size={14} className="text-slate-950" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};



