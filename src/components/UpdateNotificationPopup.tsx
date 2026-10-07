// src/components/UpdateNotificationPopup.tsx
import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { RefreshCw, ArrowRight, Clock, Sparkles, ShieldCheck } from 'lucide-react';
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
      // Sempre que uma nova atualização é notificada, garante que o aviso seja visível
      setIsPostponed(false);
    };

    const unsubscribe = updateCheckerService.subscribe(handleUpdate);

    // Verificação inicial
    updateCheckerService.checkForUpdates().catch(() => {});

    return () => {
      unsubscribe();
    };
  }, []);

  // Regra Obrigatória: Sempre que o usuário trocar de aba/rota no sistema:
  // 1. Verifica se existe uma nova versão no servidor
  // 2. Se houver atualização disponível (mesmo que tenha adiado antes), reexibe o aviso central obrigatoriamente
  useEffect(() => {
    if (previousPathRef.current !== location.pathname) {
      previousPathRef.current = location.pathname;

      // Executa nova checagem no servidor
      updateCheckerService.checkForUpdates().then((hasUpdate) => {
        if (hasUpdate || updateCheckerService.isUpdateAvailable) {
          // Reativa o modal central caso tenha sido adiado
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

  // Aplica a atualização de forma estritamente explícita por clique do operador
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
    <div 
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm select-none animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-dialog-title"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xl p-6 sm:p-7 text-slate-800 dark:text-slate-100 transition-all scale-100">
        {/* Glow sutil de fundo */}
        <div className="absolute -top-16 -right-16 w-36 h-36 bg-amber-500/15 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 -left-16 w-36 h-36 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center text-center">
          {/* Ícone Pulsante Central */}
          <div className="relative w-14 h-14 mb-4 flex items-center justify-center rounded-2xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/20 shadow-inner">
            <RefreshCw 
              size={26} 
              className={isReloading ? "animate-spin text-amber-500" : "animate-[spin_8s_linear_infinite]"} 
            />
            <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-amber-500"></span>
            </span>
          </div>

          {/* Badge de Atualização Obrigatória */}
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 mb-2">
            <Sparkles size={12} className="text-amber-500" />
            <span>Atualização do Sistema</span>
          </div>

          {/* Título Principal Conforme Especificação */}
          <h3 id="update-dialog-title" className="text-lg font-black text-slate-900 dark:text-white tracking-tight uppercase">
            NOVA ATUALIZAÇÃO DISPONÍVEL
          </h3>

          {/* Mensagem Clara e Discreta */}
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2.5 leading-relaxed font-normal">
            Uma nova versão do sistema está pronta no servidor. Para garantir a segurança, integridade dos dados e novas melhorias, carregue a nova versão.
          </p>

          {/* Ações: Atualizar Agora (Obrigatória) e Adiar Momentaneamente */}
          <div className="mt-6 w-full space-y-2.5">
            <button
              type="button"
              onClick={handleApplyUpdate}
              disabled={isReloading}
              className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-600 to-amber-700 hover:from-amber-400 hover:to-amber-600 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-amber-500/30 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-70"
            >
              {isReloading ? (
                <>
                  <RefreshCw size={16} className="animate-spin text-slate-950" />
                  <span>Carregando Nova Versão...</span>
                </>
              ) : (
                <>
                  <span>ATUALIZAR AGORA</span>
                  <ArrowRight size={16} className="text-slate-950" />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handlePostpone}
              disabled={isReloading}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Clock size={13} />
              <span>Adiar momentaneamente (lembrar ao trocar de tela)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UpdateNotificationPopup;
