// src/components/UpdateNotificationPopup.tsx
import React, { useState, useEffect } from 'react';
import { Sparkles, RefreshCw, X, ArrowRight, ShieldCheck } from 'lucide-react';
import { updateCheckerService, RemoteVersionInfo } from '../services/updateCheckerService';

export const UpdateNotificationPopup: React.FC = () => {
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

  if (!updateInfo || isDismissed) {
    return null;
  }

  const handleApplyUpdate = async () => {
    setIsReloading(true);
    await updateCheckerService.forceUpdateAndReload();
  };

  return (
    <div 
      className="fixed bottom-5 right-5 z-[9999] max-w-md w-[calc(100vw-2.5rem)] animate-in fade-in slide-in-from-bottom-5 duration-300"
      role="alert"
      aria-live="assertive"
    >
      <div className="relative overflow-hidden rounded-2xl bg-slate-900/95 text-white p-5 border border-sky-500/40 shadow-2xl shadow-sky-950/80 backdrop-blur-xl ring-1 ring-sky-400/20">
        {/* Glow de fundo */}
        <div className="absolute -top-12 -right-12 w-32 h-32 bg-sky-500/20 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-12 -left-12 w-32 h-32 bg-indigo-500/20 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex items-start gap-4">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-lg shadow-sky-500/30 ring-2 ring-sky-300/30">
            <RefreshCw size={22} className={isReloading ? "animate-spin" : "animate-[spin_10s_linear_infinite]"} />
          </div>

          <div className="flex-1 min-w-0 pr-6">
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-sky-500/20 text-sky-300 border border-sky-500/30">
                <Sparkles size={11} />
                Sistema Atualizado
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                {updateInfo.version || 'v.Recente'}
              </span>
            </div>

            <h4 className="text-sm font-black text-white tracking-tight">
              Nova Atualização Disponível!
            </h4>

            <p className="text-xs text-slate-300 mt-1 leading-relaxed">
              {updateInfo.description || 'Uma versão recente do sistema foi publicada no servidor com novas funcionalidades e melhorias.'}
            </p>

            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleApplyUpdate}
                disabled={isReloading}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-slate-950 font-black text-xs flex items-center gap-2 shadow-lg shadow-sky-500/30 transition-all transform active:scale-95 cursor-pointer disabled:opacity-70"
              >
                {isReloading ? (
                  <>
                    <RefreshCw size={14} className="animate-spin text-slate-950" />
                    <span>Sincronizando...</span>
                  </>
                ) : (
                  <>
                    <span>Atualizar Agora</span>
                    <ArrowRight size={14} className="text-slate-950" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsDismissed(true)}
                disabled={isReloading}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700/80 text-slate-300 font-semibold text-xs transition cursor-pointer border border-slate-700/60"
              >
                Lembrar depois
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsDismissed(true)}
            aria-label="Fechar aviso"
            className="absolute top-3 right-3 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};
