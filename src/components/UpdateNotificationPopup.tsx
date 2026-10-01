// src/components/UpdateNotificationPopup.tsx
import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { RefreshCw, ArrowRight } from 'lucide-react';
import { updateCheckerService, RemoteVersionInfo } from '../services/updateCheckerService';

export const UpdateNotificationPopup: React.FC = () => {
  const location = useLocation();
  const [updateInfo, setUpdateInfo] = useState<RemoteVersionInfo | null>(null);
  const [isReloading, setIsReloading] = useState<boolean>(false);
  const [isModoApresentacao, setIsModoApresentacao] = useState<boolean>(() => {
    return (
      document.body.dataset.modoApresentacao === 'true' ||
      sessionStorage.getItem('talos_modo_apresentacao') === 'true'
    );
  });

  // Rota ativa no momento em que a atualização foi detectada
  const initialRouteRef = useRef<string>(location.pathname);
  const updateAvailableRef = useRef<boolean>(false);

  // Verifica estado do Modo Apresentação
  const checkModoApresentacao = (): boolean => {
    const active =
      document.body.dataset.modoApresentacao === 'true' ||
      sessionStorage.getItem('talos_modo_apresentacao') === 'true' ||
      Boolean(document.querySelector('[data-modo-apresentacao="true"]'));
    setIsModoApresentacao(active);
    return active;
  };

  const handleApplyUpdate = async () => {
    setIsReloading(true);
    await updateCheckerService.forceUpdateAndReload();
  };

  const handleApplyUpdateSilent = async (forApresentacao = false) => {
    if (isReloading) return;
    setIsReloading(true);
    if (forApresentacao) {
      sessionStorage.setItem('talos_reopen_modo_apresentacao', 'true');
    }
    await updateCheckerService.forceUpdateAndReload();
  };

  // 1. Escuta detecção de atualizações pelo updateCheckerService
  useEffect(() => {
    const handleUpdate = (info: RemoteVersionInfo) => {
      setUpdateInfo(info);
      updateAvailableRef.current = true;
      initialRouteRef.current = location.pathname;

      // REGRA EXCLUSIVA PARA MODO APRESENTAÇÃO:
      // O operador não possui mouse (TV/Monitor). Se houver atualização,
      // atualiza a tela automaticamente sem intervenção do usuário!
      if (checkModoApresentacao()) {
        handleApplyUpdateSilent(true);
      }
    };

    const unsubscribe = updateCheckerService.subscribe(handleUpdate);
    return () => {
      unsubscribe();
    };
  }, [location.pathname]);

  // 2. Escuta mudanças no Modo Apresentação
  useEffect(() => {
    const handleApresentacaoChange = (e: any) => {
      const active = Boolean(e?.detail?.isOpen);
      setIsModoApresentacao(active);

      // Se entrou no Modo Apresentação com atualização já pendente, atualiza silenciosamente na hora
      if (active && updateAvailableRef.current && !isReloading) {
        handleApplyUpdateSilent(true);
      }
    };

    window.addEventListener('talos_modo_apresentacao_change', handleApresentacaoChange);
    return () => {
      window.removeEventListener('talos_modo_apresentacao_change', handleApresentacaoChange);
    };
  }, [isReloading]);

  // 3. Atualização Silenciosa em Navegação entre Abas / Módulos:
  // Se houver atualização pendente e o usuário navegar entre abas ou módulos,
  // aplica a atualização de forma silenciosa e transparente.
  useEffect(() => {
    if (!updateInfo || isReloading) return;

    // A. Mudança de rota (módulos diferentes)
    if (initialRouteRef.current && initialRouteRef.current !== location.pathname) {
      handleApplyUpdateSilent(false);
      return;
    }

    // B. Mudança de sub-abas ou abas de módulos via evento
    const handleNavigationChange = () => {
      handleApplyUpdateSilent(false);
    };

    // C. Clique em elementos de navegação de abas
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const isTab = target.closest('[role="tab"], [data-tab], .tab-button, button[id*="tab"]');
      if (isTab) {
        handleApplyUpdateSilent(false);
      }
    };

    window.addEventListener('talos_navigation_change', handleNavigationChange);
    window.addEventListener('click', handleGlobalClick, true);

    return () => {
      window.removeEventListener('talos_navigation_change', handleNavigationChange);
      window.removeEventListener('click', handleGlobalClick, true);
    };
  }, [location.pathname, updateInfo, isReloading]);

  // Se não houver atualização OU se estiver no Modo Apresentação, NÃO renderiza o pop-up
  if (!updateInfo || isModoApresentacao) {
    return null;
  }

  return (
    <div 
      className="fixed bottom-5 right-5 z-[9999] max-w-sm w-[calc(100vw-2.5rem)] animate-in fade-in slide-in-from-bottom-5 duration-300 pointer-events-auto"
      role="alert"
      aria-live="assertive"
    >
      <div className="relative overflow-hidden rounded-2xl bg-slate-900/95 text-white p-4 sm:p-5 border border-slate-700/80 shadow-2xl shadow-black/80 backdrop-blur-xl">
        {/* Glow sutil de fundo */}
        <div className="absolute -top-10 -right-10 w-28 h-28 bg-sky-500/10 rounded-full blur-2xl pointer-events-none" />
        <div className="absolute -bottom-10 -left-10 w-28 h-28 bg-indigo-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3.5">
          {/* Indicador de atualização rotativo */}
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
              Clique no botão para sincronizar o sistema
            </p>

            {/* Apenas o botão de Atualizar Agora — sem opção de fechar ou cancelar conforme solicitado */}
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={handleApplyUpdate}
                disabled={isReloading}
                className="w-full px-4 py-2 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 text-slate-950 font-black text-xs flex items-center justify-center gap-2 shadow-md shadow-sky-500/25 transition-all transform active:scale-95 cursor-pointer disabled:opacity-70"
              >
                {isReloading ? (
                  <>
                    <RefreshCw size={14} className="animate-spin text-slate-950" />
                    <span>Sincronizando Sistema...</span>
                  </>
                ) : (
                  <>
                    <span>Atualizar Agora</span>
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


